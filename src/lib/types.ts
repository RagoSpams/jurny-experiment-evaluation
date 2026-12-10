export type Variant = "A" | "B";
export type Customer = {
  customer_id: string;
  variant: Variant;
  question: string;
  customer_response: string | null;
  input: string;
  converted: 0 | 1;
};
export type ObservedCustomer = Customer & { id: string };
export type Dataset = {
  id: string;
  name: string;
  row_count: number;
  created_at: string;
  source: "upload" | "sample";
};
export type RunStatus =
  "queued" | "running" | "completed" | "partial" | "failed";
export type ExperimentSetup = {
  scenario_a: string;
  scenario_b: string;
  audience: string;
  population_size: number;
};
export type RunConfig = ExperimentSetup & {
  mode: "stub" | "http";
  adapterVersion: string;
  evaluationType: "population";
};
export type Run = {
  id: string;
  dataset_id: string;
  name: string;
  dataset_name: string;
  row_count: number;
  status: RunStatus;
  created_at: string;
  completed_at: string | null;
  config: RunConfig;
  processed: number;
  failures: number;
  source: Dataset["source"];
};
export type Simulation = {
  variant: Variant;
  population_size: number | null;
  converted_count: number | null;
  not_converted_count: number | null;
  error: string | null;
  latency_ms: number;
  attempts: number;
};
export type VariantMetrics = {
  variant: Variant;
  n: number;
  conversions: number;
  nonConversions: number;
  actual: number;
  actualNotConverted: number;
  simulated: number | null;
  simulatedNotConverted: number | null;
  simulationN: number | null;
  simulatedConversions: number | null;
  simulatedNonConversions: number | null;
  error: number | null;
  interval: [number, number];
};
export type Metrics = {
  variants: VariantMetrics[];
  observed: {
    n: number;
    conversions: number;
    nonConversions: number;
    rate: number;
    nonConversionRate: number;
  };
  simulatedPopulation: number;
  meanError: number | null;
  actualLift: number;
  simulatedLift: number | null;
  liftError: number | null;
  agreement: boolean | null;
  liftInterval: [number, number];
};
export type RunDetail = {
  run: Run;
  metrics: Metrics;
  customers: ObservedCustomer[];
  simulations: Simulation[];
};
