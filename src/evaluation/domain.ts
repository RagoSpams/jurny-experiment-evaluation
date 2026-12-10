export type ArmId = "A" | "B";
export type Counts = { participants: number; conversions: number };
export type ExperimentArm = {
  description: string;
  url: string | null;
  actual: Counts | null;
};
export type ExperimentInput = {
  name: string;
  description: string;
  product_context: string;
  audience: string;
  conversion_objective: string;
  variant_a: ExperimentArm;
  variant_b: ExperimentArm;
  start_date: string | null;
  end_date: string | null;
  metadata: Record<string, string | number | boolean>;
  fixture_key: string;
};
export type ExperimentRecord = ExperimentInput & {
  id: string;
  version: number;
  source: "manual" | "upload" | "demo";
  occurred_on: string;
  created_at: string;
};
export type EvaluationStatus =
  "queued" | "running" | "completed" | "partial" | "failed";
export type ProviderRequest = {
  request_id: string;
  run_id: string;
  experiment_id: string;
  experiment_version: number;
  variant_id: ArmId;
  variant_description: string;
  variant_url: string | null;
  product_context: string;
  audience: string;
  conversion_objective: string;
  configuration_id: string;
  seed: number;
  fixture_key: string;
  retry_of: string | null;
};
export type ProviderResponse = {
  run_id: string;
  variant_id: ArmId;
  configuration_id: string;
  predicted_rate: number;
  non_conversion_rate: number;
  status: "completed";
  simulated_population_size?: number;
  provider_version: string;
  metadata: { mock: boolean; fixture?: string };
};
export type StructuredError = {
  code: string;
  message: string;
  retryable: boolean;
};
export type EvaluationOutput = {
  variant_id: ArmId;
  response: ProviderResponse | null;
  error: StructuredError | null;
  attempts: number;
  latency_ms: number;
  reused_from: string | null;
};
export type ArmEvaluation = {
  variant: ArmId;
  participants: number | null;
  conversions: number | null;
  actual: number | null;
  predicted: number | null;
  actual_non_conversion: number | null;
  predicted_non_conversion: number | null;
  absolute_error: number | null;
  signed_error: number | null;
  interval: [number, number] | null;
};
export type Winner = "A" | "B" | "tie";
export type EvaluationMetrics = {
  methodology: "conversion-v2";
  validated: boolean;
  arms: ArmEvaluation[];
  mean_absolute_error: number | null;
  mean_signed_error: number | null;
  actual_lift: number | null;
  predicted_lift: number | null;
  actual_relative_lift: number | null;
  predicted_relative_lift: number | null;
  lift_error: number | null;
  actual_winner: Winner | null;
  predicted_winner: Winner | null;
  winner_agreement: boolean | null;
  lift_interval: [number, number] | null;
  supported_winner: "A" | "B" | "inconclusive" | null;
};
export type EvaluationRun = {
  id: string;
  experiment_id: string;
  configuration_id: string;
  seed: number;
  provider_id: string;
  provider_version: string;
  status: EvaluationStatus;
  retry_of: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  metrics: EvaluationMetrics | null;
  snapshot: ExperimentRecord;
  outputs: EvaluationOutput[];
};
export type PlatformData = {
  experiments: ExperimentRecord[];
  runs: EvaluationRun[];
};
