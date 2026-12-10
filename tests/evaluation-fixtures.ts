import type {
  EvaluationOutput,
  ExperimentRecord,
  EvaluationRun,
} from "../src/evaluation/domain";
import { demoInputs } from "../src/evaluation/fixtures";
export const experiment: ExperimentRecord = {
  ...demoInputs()[0],
  id: "a0000000-0000-4000-8000-000000000001",
  version: 1,
  source: "demo",
  occurred_on: "2026-09-12",
  created_at: "2026-09-12T12:00:00Z",
};
export function output(variant: "A" | "B", rate: number): EvaluationOutput {
  return {
    variant_id: variant,
    response: {
      run_id: "a0000000-0000-4000-8000-000000000002",
      variant_id: variant,
      configuration_id: "reference-v1",
      predicted_rate: rate,
      non_conversion_rate: 1 - rate,
      status: "completed",
      provider_version: "aggregate-stub-v1",
      metadata: { mock: true },
    },
    error: null,
    attempts: 1,
    latency_ms: 1,
    reused_from: null,
  };
}
export function run(extra: Partial<EvaluationRun> = {}): EvaluationRun {
  return {
    id: "a0000000-0000-4000-8000-000000000002",
    experiment_id: experiment.id,
    configuration_id: "reference-v1",
    seed: 42,
    provider_id: "stub",
    provider_version: "aggregate-stub-v1",
    status: "completed",
    retry_of: null,
    created_at: "2026-09-13T12:00:00Z",
    started_at: "2026-09-13T12:00:00Z",
    completed_at: "2026-09-13T12:01:00Z",
    metrics: null,
    snapshot: experiment,
    outputs: [output("A", 0.13), output("B", 0.17)],
    ...extra,
  };
}
