import type { Customer, Metrics, Simulation, VariantMetrics } from "./types";

export function wilsonInterval(successes: number, n: number): [number, number] {
  if (!n) return [0, 1];
  const z = 1.95996398454,
    p = successes / n,
    d = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / d;
  const margin = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, center - margin), Math.min(1, center + margin)];
}
/** Compare independent observed and synthetic cohorts within each treatment. */
export function calculateMetrics(
  rows: Customer[],
  simulations: Simulation[],
): Metrics {
  const variants: VariantMetrics[] = (["A", "B"] as const).map((variant) => {
    const group = rows.filter((r) => r.variant === variant),
      n = group.length;
    const conversions = group.reduce((a, r) => a + r.converted, 0);
    const simulation = simulations.find(
      (s) => s.variant === variant && !s.error && s.population_size !== null,
    );
    const simulationN = simulation?.population_size ?? null;
    const simulatedConversions = simulation?.converted_count ?? null;
    const simulatedNonConversions = simulation?.not_converted_count ?? null;
    const simulated =
      simulationN && simulatedConversions !== null
        ? simulatedConversions / simulationN
        : null;
    const actual = n ? conversions / n : 0;
    return {
      variant,
      n,
      conversions,
      nonConversions: n - conversions,
      actual,
      actualNotConverted: 1 - actual,
      simulated,
      simulatedNotConverted: simulated === null ? null : 1 - simulated,
      simulationN,
      simulatedConversions,
      simulatedNonConversions,
      error: simulated === null ? null : Math.abs(simulated - actual),
      interval: wilsonInterval(conversions, n),
    };
  });
  const [a, b] = variants;
  const actualLift = b.actual - a.actual;
  const simulatedLift =
    a.simulated !== null && b.simulated !== null
      ? b.simulated - a.simulated
      : null;
  // Newcombe difference interval from independent Wilson intervals, for B minus A.
  const liftInterval: [number, number] = [
    Math.max(
      -1,
      actualLift -
        Math.sqrt(
          (b.actual - b.interval[0]) ** 2 + (a.interval[1] - a.actual) ** 2,
        ),
    ),
    Math.min(
      1,
      actualLift +
        Math.sqrt(
          (b.interval[1] - b.actual) ** 2 + (a.actual - a.interval[0]) ** 2,
        ),
    ),
  ];
  const n = rows.length,
    conversions = a.conversions + b.conversions;
  return {
    variants,
    observed: {
      n,
      conversions,
      nonConversions: n - conversions,
      rate: n ? conversions / n : 0,
      nonConversionRate: n ? (n - conversions) / n : 0,
    },
    simulatedPopulation: variants.reduce(
      (sum, v) => sum + (v.simulationN || 0),
      0,
    ),
    meanError:
      a.error !== null && b.error !== null ? (a.error + b.error) / 2 : null,
    actualLift,
    simulatedLift,
    liftError:
      simulatedLift === null ? null : Math.abs(simulatedLift - actualLift),
    agreement:
      simulatedLift === null
        ? null
        : Math.sign(actualLift) === Math.sign(simulatedLift),
    liftInterval,
  };
}
