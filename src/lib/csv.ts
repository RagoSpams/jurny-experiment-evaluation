import { parse } from "csv-parse/sync";
import type { Customer } from "./types";
import { demoExperiment } from "./experiment";
export const MAX_ROWS = 10000;
export const MAX_BYTES = 5 * 1024 * 1024;
const canonical = [
  "customer_id",
  "variant",
  "question",
  "customer_response",
  "converted",
];
const legacy = ["customer_id", "variant", "input", "converted"];
export function parseCustomers(csv: string): Customer[] {
  if (Buffer.byteLength(csv, "utf8") > MAX_BYTES)
    throw new Error("CSV exceeds the 5 MB limit.");
  let records: string[][];
  try {
    records = parse(csv, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      max_record_size: 45000,
    });
  } catch {
    throw new Error("CSV could not be read. Check quotes and column counts.");
  }
  const header = records.shift();
  if (!header || new Set(header).size !== header.length)
    throw new Error(
      "Required columns: customer_id, variant, question, customer_response, converted.",
    );
  const modern =
    canonical.every((c) => header.includes(c)) &&
    header.every((c) => [...canonical, "input"].includes(c));
  const old =
    header.length === legacy.length && legacy.every((c) => header.includes(c));
  if (!modern && !old)
    throw new Error(
      "Required columns: customer_id, variant, question, customer_response, converted. Optional: input (pre-decision context). The original four-column format is also supported.",
    );
  if (!records.length)
    throw new Error("Add at least one customer for each variant.");
  if (records.length > MAX_ROWS)
    throw new Error(
      `CSV exceeds the ${MAX_ROWS.toLocaleString()} customer limit.`,
    );
  const seen = new Set<string>();
  const rows = records.map((record, i) => {
    const line = i + 2;
    if (record.length !== header.length)
      throw new Error(`Row ${line}: column count does not match the header.`);
    const row = Object.fromEntries(header.map((key, j) => [key, record[j]]));
    if (!row.customer_id || row.customer_id.length > 200)
      throw new Error(
        `Row ${line}: customer_id must contain 1–200 characters.`,
      );
    if (seen.has(row.customer_id))
      throw new Error(
        `Row ${line}: duplicate customer_id. Count each customer once across A and B.`,
      );
    seen.add(row.customer_id);
    if (row.variant !== "A" && row.variant !== "B")
      throw new Error(`Row ${line}: variant must be A or B.`);
    const question = modern ? row.question : row.input;
    if (!question || question.length > 20000)
      throw new Error(
        `Row ${line}: question must contain 1–20,000 characters.`,
      );
    if (
      modern &&
      (!row.customer_response || row.customer_response.length > 20000)
    )
      throw new Error(
        `Row ${line}: customer_response must contain 1–20,000 characters.`,
      );
    if ((row.input || "").length > 20000)
      throw new Error(`Row ${line}: input exceeds 20,000 characters.`);
    if (row.converted !== "0" && row.converted !== "1")
      throw new Error(`Row ${line}: converted must be 0 or 1.`);
    return {
      customer_id: row.customer_id,
      variant: row.variant,
      question,
      customer_response: modern ? row.customer_response : null,
      input: row.input || "",
      converted: Number(row.converted),
    } as Customer;
  });
  if (
    !rows.some((r) => r.variant === "A") ||
    !rows.some((r) => r.variant === "B")
  )
    throw new Error("Include customers from both variants A and B.");
  return rows;
}
export function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[\s]*[=+@\-\t\r]/.test(text))
    text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function sampleCsv(): string {
  const rows = [[...canonical, "input"].join(",")];
  for (let i = 0; i < 240; i++) {
    const variant = i % 2 === 0 ? "A" : "B";
    const index = Math.floor(i / 2);
    const converted = (index * 37) % 120 < (variant === "A" ? 42 : 60) ? 1 : 0;
    const question =
      variant === "A" ? demoExperiment.scenario_a : demoExperiment.scenario_b;
    const response = converted
      ? "I completed the purchase."
      : "I left without purchasing.";
    const contexts = [
      "Returning shopper; desktop",
      "First-time shopper; mobile",
      "Returning shopper; mobile",
      "First-time shopper; desktop",
    ];
    rows.push(
      [
        `demo_${String(i + 1).padStart(3, "0")}`,
        variant,
        question,
        response,
        converted,
        contexts[index % 4],
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return rows.join("\r\n");
}
