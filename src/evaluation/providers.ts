import { hostedDemo } from "../lib/demo-limits";
import { createHash } from "node:crypto";
import { z } from "zod";
import type {
  ArmId,
  EvaluationRun,
  ExperimentRecord,
  ProviderRequest,
  ProviderResponse,
  StructuredError,
} from "./domain";
import { configurationIds } from "./schema";
export { configurations } from "./providers-catalog";
export const requestSchema = z
  .object({
    request_id: z.string(),
    run_id: z.uuid(),
    experiment_id: z.uuid(),
    experiment_version: z.number().int().positive(),
    variant_id: z.enum(["A", "B"]),
    variant_description: z.string().min(5),
    variant_url: z.string().nullable(),
    product_context: z.string(),
    audience: z.string(),
    conversion_objective: z.string(),
    configuration_id: z.enum(configurationIds),
    seed: z.number().int().nonnegative(),
    fixture_key: z.string(),
    retry_of: z.uuid().nullable(),
  })
  .strict();
export const responseSchema = z
  .object({
    run_id: z.uuid(),
    variant_id: z.enum(["A", "B"]),
    configuration_id: z.string(),
    predicted_rate: z.number().finite().min(0).max(1),
    non_conversion_rate: z.number().finite().min(0).max(1),
    status: z.literal("completed"),
    simulated_population_size: z
      .number()
      .int()
      .positive()
      .max(1000000000)
      .optional(),
    provider_version: z.string().min(1),
    metadata: z.object({ mock: z.boolean(), fixture: z.string().optional() }),
  })
  .strict()
  .refine(
    (v) => Math.abs(v.predicted_rate + v.non_conversion_rate - 1) < 1e-9,
    "Rates must sum to 1.",
  );
export class ProviderError extends Error {
  constructor(
    public code: string,
    message: string,
    public retryable: boolean,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
export interface SimulationProvider {
  id: string;
  version: string;
  simulate(
    request: ProviderRequest,
    context: { attempt: number; signal: AbortSignal },
  ): Promise<ProviderResponse>;
}
export function buildProviderRequest(
  experiment: ExperimentRecord,
  run: Pick<EvaluationRun, "id" | "configuration_id" | "seed" | "retry_of">,
  variant: ArmId,
): ProviderRequest {
  const arm = variant === "A" ? experiment.variant_a : experiment.variant_b;
  return requestSchema.parse({
    request_id: `${run.id}:${variant}`,
    run_id: run.id,
    experiment_id: experiment.id,
    experiment_version: experiment.version,
    variant_id: variant,
    variant_description: arm.description,
    variant_url: arm.url,
    product_context: experiment.product_context,
    audience: experiment.audience,
    conversion_objective: experiment.conversion_objective,
    configuration_id: run.configuration_id,
    seed: run.seed,
    fixture_key: experiment.fixture_key,
    retry_of: run.retry_of,
  });
}
const independentFixtures: Record<string, [number, number]> = {
  checkout: [0.13, 0.17],
  shipping: [0.22, 0.27],
  pricing: [0.24, 0.28],
  onboarding: [0.31, 0.37],
  cta: [0.18, 0.22],
};
export class StubProvider implements SimulationProvider {
  id = "stub";
  version = "aggregate-stub-v1";
  async simulate(
    input: ProviderRequest,
    context: { attempt: number; signal: AbortSignal },
  ): Promise<ProviderResponse> {
    const r = requestSchema.parse(input);
    context.signal.throwIfAborted();
    await new Promise((resolve) => setTimeout(resolve, 80));
    context.signal.throwIfAborted();
    if (r.configuration_id === "timeout")
      throw new ProviderError("TIMEOUT", "Simulated provider timeout.", true);
    if (
      r.configuration_id === "failure" ||
      (r.configuration_id === "failure-once" && !r.retry_of)
    )
      throw new ProviderError(
        "PROVIDER_FAILURE",
        "Simulated provider failure. This fixture can recover through its retry flow.",
        false,
      );
    if (r.configuration_id === "transient" && context.attempt === 1)
      throw new ProviderError(
        "UNAVAILABLE",
        "Simulated temporary provider unavailability.",
        true,
      );
    const hash =
      createHash("sha256")
        .update(
          `${r.variant_description}|${r.product_context}|${r.audience}|${r.seed}`,
        )
        .digest()
        .readUInt32BE(0) / 0x100000000;
    const pair = independentFixtures[r.fixture_key];
    let rate = pair ? pair[r.variant_id === "A" ? 0 : 1] : 0.06 + hash * 0.3;
    if (r.configuration_id === "candidate-v2") rate -= 0.01;
    if (r.configuration_id === "overpredict") rate += 0.12;
    if (r.configuration_id === "underpredict") rate -= 0.1;
    if (r.configuration_id === "wrong-winner")
      rate = pair
        ? pair[r.variant_id === "A" ? 1 : 0]
        : r.variant_id === "A"
          ? 0.4
          : 0.05;
    if (r.configuration_id === "tie") rate = 0.2;
    rate = Math.min(1, Math.max(0, Number(rate.toFixed(6))));
    return {
      run_id: r.run_id,
      variant_id: r.variant_id,
      configuration_id: r.configuration_id,
      predicted_rate: rate,
      non_conversion_rate: 1 - rate,
      status: "completed",
      provider_version: this.version,
      metadata: { mock: true, fixture: r.fixture_key },
    };
  }
}
export class HttpProvider implements SimulationProvider {
  id = "http";
  version = "aggregate-http-v1";
  constructor(
    private url: string,
    private apiKey?: string,
  ) {}
  async simulate(
    input: ProviderRequest,
    { signal }: { signal: AbortSignal; attempt: number },
  ): Promise<ProviderResponse> {
    const request = requestSchema.parse(input);
    const response = await fetch(this.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": request.request_id,
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify(request),
      signal,
    });
    if (!response.ok)
      throw new ProviderError(
        `HTTP_${response.status}`,
        `Simulation service returned HTTP ${response.status}.`,
        response.status === 429 || response.status >= 500,
      );
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new ProviderError(
        "INVALID_RESPONSE",
        "Simulation service did not return JSON.",
        false,
      );
    }
    const parsed = responseSchema.safeParse(body);
    if (!parsed.success)
      throw new ProviderError(
        "INVALID_RESPONSE",
        "Simulation service returned an invalid aggregate rate response.",
        false,
      );
    return parsed.data;
  }
}
export function getProvider(
  id = process.env.SIMULATION_PROVIDER || "stub",
): SimulationProvider {
  if (hostedDemo() && id !== "stub")
    throw new ProviderError(
      "CONFIGURATION",
      "Only mock simulations are permitted in the public demo.",
      false,
    );
  if (id === "stub") return new StubProvider();
  if (id === "http" && process.env.SIMULATION_API_URL)
    return new HttpProvider(
      process.env.SIMULATION_API_URL,
      process.env.SIMULATION_API_KEY,
    );
  throw new ProviderError(
    "CONFIGURATION",
    "The requested simulation provider is not configured.",
    false,
  );
}
export async function executeSimulation(
  provider: SimulationProvider,
  request: ProviderRequest,
  options = { timeoutMs: 5000, backoffMs: 100 },
) {
  const started = performance.now();
  if (!requestSchema.safeParse(request).success) {
    return {
      variant_id: request.variant_id,
      response: null,
      error: {
        code: "INVALID_REQUEST",
        message: "Simulation request failed its input contract.",
        retryable: false,
      },
      attempts: 1,
      latency_ms: 0,
      reused_from: null,
    };
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const raw = await provider.simulate(request, {
        attempt,
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      const parsed = responseSchema.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.run_id !== request.run_id ||
        parsed.data.variant_id !== request.variant_id ||
        parsed.data.configuration_id !== request.configuration_id
      )
        throw new ProviderError(
          "INVALID_RESPONSE",
          "Simulation response does not match its request or contains invalid rates.",
          false,
        );
      return {
        variant_id: request.variant_id,
        response: parsed.data,
        error: null,
        attempts: attempt,
        latency_ms: Math.round(performance.now() - started),
        reused_from: null,
      };
    } catch (error) {
      const e =
        error instanceof ProviderError
          ? error
          : error instanceof Error &&
              (error.name === "TimeoutError" || error.name === "AbortError")
            ? new ProviderError(
                "TIMEOUT",
                "Simulation request timed out.",
                true,
              )
            : new ProviderError(
                "NETWORK",
                "Simulation service could not be reached.",
                true,
              );
      if (attempt === 3 || !e.retryable) {
        const failure: StructuredError = {
          code: e.code,
          message: e.message,
          retryable: e.retryable,
        };
        return {
          variant_id: request.variant_id,
          response: null,
          error: failure,
          attempts: attempt,
          latency_ms: Math.round(performance.now() - started),
          reused_from: null,
        };
      }
      await new Promise((resolve) =>
        setTimeout(resolve, options.backoffMs * attempt),
      );
    }
  }
  throw new Error("Unreachable retry state");
}
