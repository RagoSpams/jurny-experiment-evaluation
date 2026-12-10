import { configurationIds } from "./providers-catalog";
import { z } from "zod";
import { parse } from "csv-parse/sync";
import type { ExperimentInput } from "./domain";
const text = (min: number, max = 5000) => z.string().trim().min(min).max(max);
const counts = z
  .object({
    participants: z.number().int().min(1).max(1000000000),
    conversions: z.number().int().min(0).max(1000000000),
  })
  .strict()
  .refine((v) => v.conversions <= v.participants, {
    message: "Conversions cannot exceed participants.",
    path: ["conversions"],
  });
const webUrl = z
  .string()
  .url()
  .max(2000)
  .refine((v) => /^https?:\/\//i.test(v), "Use an http or https URL.")
  .nullable()
  .default(null);
const arm = z
  .object({
    description: text(5, 10000),
    url: webUrl,
    actual: counts.nullable().default(null),
  })
  .strict();
export const experimentInputSchema = z
  .object({
    name: text(3, 120),
    description: text(0).default(""),
    product_context: text(3),
    audience: text(0).default(""),
    conversion_objective: text(3, 2000),
    variant_a: arm,
    variant_b: arm,
    start_date: z.iso.date().nullable().default(null),
    end_date: z.iso.date().nullable().default(null),
    metadata: z
      .record(
        z.string().max(100),
        z.union([z.string().max(1000), z.number().finite(), z.boolean()]),
      )
      .default({}),
    fixture_key: z
      .enum(["generic", "checkout", "shipping", "pricing", "onboarding", "cta"])
      .default("generic"),
  })
  .strict()
  .refine((v) => Boolean(v.variant_a.actual) === Boolean(v.variant_b.actual), {
    message:
      "Provide actual participant/conversion counts for both variants, or neither.",
    path: ["variant_b", "actual"],
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    message: "End date must be on or after start date.",
    path: ["end_date"],
  });
export { configurationIds } from "./providers-catalog";
export const runInputSchema = z
  .object({
    configuration_id: z.enum(configurationIds).default("reference-v1"),
    seed: z.number().int().min(0).max(2147483647).default(42),
    request_key: z.uuid(),
  })
  .strict();
export function validationMessage(error: z.ZodError) {
  return error.issues
    .map((i) => `${i.path.join(".") || "record"}: ${i.message}`)
    .join("; ");
}
export function parseExperiment(input: unknown): ExperimentInput {
  const parsed = experimentInputSchema.safeParse(input);
  if (!parsed.success) throw new Error(validationMessage(parsed.error));
  return parsed.data;
}
const csvFields = [
  "name",
  "description",
  "product_context",
  "audience",
  "conversion_objective",
  "variant_a_description",
  "variant_a_url",
  "participants_a",
  "conversions_a",
  "variant_b_description",
  "variant_b_url",
  "participants_b",
  "conversions_b",
  "start_date",
  "end_date",
  "fixture_key",
  "actual_rate_a",
  "actual_rate_b",
];
function numeric(value: string, field: string) {
  if (!/^\d+$/.test(value))
    throw new Error(`${field}: use a nonnegative whole number.`);
  return Number(value);
}
export function parseExperimentFile(
  contents: string,
  format: "csv" | "json",
): ExperimentInput[] {
  if (Buffer.byteLength(contents, "utf8") > 2 * 1024 * 1024)
    throw new Error("Experiment file exceeds 2 MB.");
  let values: unknown[];
  if (format === "json") {
    let body: unknown;
    try {
      body = JSON.parse(contents);
    } catch {
      throw new Error(
        "JSON could not be read. Check brackets and quotation marks.",
      );
    }
    values = Array.isArray(body)
      ? body
      : body && typeof body === "object" && "experiments" in body
        ? (body as { experiments: unknown[] }).experiments
        : [body];
    if (!Array.isArray(values))
      throw new Error("experiments must be an array.");
  } else {
    let records: string[][];
    try {
      records = parse(contents, {
        bom: true,
        skip_empty_lines: true,
        trim: true,
        max_record_size: 60000,
      });
    } catch {
      throw new Error(
        "CSV could not be read. Check quotation marks and column counts.",
      );
    }
    const header = records.shift();
    const required = [
      "name",
      "product_context",
      "conversion_objective",
      "variant_a_description",
      "variant_b_description",
    ];
    if (
      !header ||
      new Set(header).size !== header.length ||
      required.some((c) => !header.includes(c)) ||
      header.some((c) => !csvFields.includes(c))
    )
      throw new Error(
        `CSV needs ${required.join(", ")}. Use the downloadable aggregate template; duplicate or unknown headers are not allowed.`,
      );
    values = records.map((r, i) => {
      if (r.length !== header.length)
        throw new Error(`Row ${i + 2}: column count does not match header.`);
      const v = Object.fromEntries(header.map((k, j) => [k, r[j]]));
      const actual = (suffix: "a" | "b") => {
        const n = v[`participants_${suffix}`] || "",
          c = v[`conversions_${suffix}`] || "";
        if (!n && !c) return null;
        return {
          participants: numeric(n, `participants_${suffix}`),
          conversions: numeric(c, `conversions_${suffix}`),
        };
      };
      const a = actual("a"),
        b = actual("b");
      for (const [suffix, counts] of [
        ["a", a],
        ["b", b],
      ] as const)
        if (v[`actual_rate_${suffix}`]) {
          const rate = Number(v[`actual_rate_${suffix}`]);
          if (
            !counts ||
            !Number.isFinite(rate) ||
            rate < 0 ||
            rate > 1 ||
            Math.abs(rate - counts.conversions / counts.participants) > 1e-8
          )
            throw new Error(
              `Row ${i + 2}: actual_rate_${suffix} must be a decimal rate matching the counts.`,
            );
        }
      return {
        name: v.name,
        description: v.description || "",
        product_context: v.product_context,
        audience: v.audience || "",
        conversion_objective: v.conversion_objective,
        variant_a: {
          description: v.variant_a_description,
          url: v.variant_a_url || null,
          actual: a,
        },
        variant_b: {
          description: v.variant_b_description,
          url: v.variant_b_url || null,
          actual: b,
        },
        start_date: v.start_date || null,
        end_date: v.end_date || null,
        fixture_key: v.fixture_key || "generic",
      };
    });
  }
  if (!values.length || values.length > 100)
    throw new Error("Import 1–100 experiments at a time.");
  const names = new Set<string>();
  return values.map((v, i) => {
    let result;
    try {
      result = parseExperiment(v);
    } catch (error) {
      throw new Error(`Record ${i + 1}: ${(error as Error).message}`);
    }
    const key = result.name.toLowerCase();
    if (names.has(key))
      throw new Error(
        `Record ${i + 1}: duplicate experiment name in this file.`,
      );
    names.add(key);
    return result;
  });
}
