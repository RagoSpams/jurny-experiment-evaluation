import { createHash } from "node:crypto";
import { hostedDemo } from "./demo-limits";
import { z } from "zod";
import type { Variant } from "./types";

export const adapterVersion = "population-v1";
// Explicit allowlist: observed IDs, answers, labels and counts never enter the simulator.
export type BlackboxRequest = {
  request_id: string;
  variant: Variant;
  scenario: string;
  audience: string;
  population_size: number;
};
export const simulationResponseSchema = z
  .object({
    population_size: z.number().int().min(1).max(10000),
    converted_count: z.number().int().nonnegative(),
    not_converted_count: z.number().int().nonnegative(),
  })
  .refine(
    (r) => r.converted_count + r.not_converted_count === r.population_size,
    "Outcome counts must sum to population_size.",
  );
export type SimulationResponse = z.infer<typeof simulationResponseSchema>;

export async function predict(
  request: BlackboxRequest,
  mode: string,
): Promise<SimulationResponse> {
  const payload: BlackboxRequest = {
    request_id: request.request_id,
    variant: request.variant,
    scenario: request.scenario,
    audience: request.audience,
    population_size: request.population_size,
  };
  if (mode === "stub") {
    await new Promise((resolve) => setTimeout(resolve, 400));
    if (payload.scenario.includes("[stub:error]"))
      throw new Error("Stub simulator rejected this scenario.");
    if (payload.scenario.includes("[stub:timeout]"))
      throw new Error("Stub simulator timed out.");
    let converted = 0;
    // Independent synthetic people with illustrative, hardcoded base rates. Not an LLM.
    const baseline = payload.scenario.toLowerCase().includes("free shipping")
      ? 0.48
      : 0.34;
    for (let i = 0; i < payload.population_size; i++) {
      const draw =
        createHash("sha256")
          .update(
            `${adapterVersion}|${payload.audience}|${payload.scenario}|persona-${i}`,
          )
          .digest()
          .readUInt32BE(0) / 0x100000000;
      if (draw < baseline) converted++;
    }
    return {
      population_size: payload.population_size,
      converted_count: converted,
      not_converted_count: payload.population_size - converted,
    };
  }
  if (hostedDemo())
    throw new Error("Only mock simulations are permitted in the public demo.");
  if (mode !== "http" || !process.env.BLACKBOX_URL)
    throw new Error("Black-box service is not configured.");
  const response = await fetch(process.env.BLACKBOX_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": payload.request_id,
      ...(process.env.BLACKBOX_API_KEY
        ? { Authorization: `Bearer ${process.env.BLACKBOX_API_KEY}` }
        : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw new Error(`Black-box service returned HTTP ${response.status}.`);
  const result = simulationResponseSchema.safeParse(await response.json());
  if (
    !result.success ||
    result.data.population_size !== payload.population_size
  )
    throw new Error("Invalid simulator counts or population size.");
  return result.data;
}
export async function predictWithRetry(request: BlackboxRequest, mode: string) {
  const started = performance.now();
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return {
        ...(await predict(request, mode)),
        error: null,
        attempts: attempt,
        latency_ms: Math.round(performance.now() - started),
      };
    } catch (e) {
      if (attempt === 3)
        return {
          population_size: null,
          converted_count: null,
          not_converted_count: null,
          error:
            mode === "stub" && e instanceof Error
              ? e.message
              : "Simulation failed after 3 attempts. Check simulator configuration.",
          attempts: attempt,
          latency_ms: Math.round(performance.now() - started),
        };
      await new Promise((resolve) => setTimeout(resolve, 150 * attempt));
    }
  }
  throw new Error("Unreachable retry state");
}
