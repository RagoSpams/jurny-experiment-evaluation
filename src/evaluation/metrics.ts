import type {
  Counts,
  EvaluationMetrics,
  EvaluationOutput,
  ExperimentRecord,
  Winner,
} from "./domain";
import { wilsonInterval } from "../lib/metrics";
export function observedRate(counts: Counts | null): number | null {
  if (!counts) return null;
  const { participants: n, conversions: c } = counts;
  if (!Number.isInteger(n) || !Number.isInteger(c) || n < 0 || c < 0 || c > n)
    throw new Error("Invalid observed counts.");
  return n === 0 ? null : c / n;
}
export function winner(a: number | null, b: number | null): Winner | null {
  return a === null || b === null
    ? null
    : Math.abs(b - a) < 1e-12
      ? "tie"
      : b > a
        ? "B"
        : "A";
}
export function relativeLift(a: number | null, b: number | null) {
  return a === null || b === null || a === 0 ? null : (b - a) / a;
}
export function evaluateExperiment(
  experiment: ExperimentRecord,
  outputs: EvaluationOutput[],
): EvaluationMetrics {
  const arms = (["A", "B"] as const).map((variant) => {
    const counts = (
      variant === "A" ? experiment.variant_a : experiment.variant_b
    ).actual;
    const actual = observedRate(counts),
      output = outputs.find((o) => o.variant_id === variant && !o.error);
    const predicted = output?.response?.predicted_rate ?? null;
    if (
      predicted !== null &&
      (!Number.isFinite(predicted) || predicted < 0 || predicted > 1)
    )
      throw new Error("Predicted rate must be finite and between 0 and 1.");
    const signed =
      actual !== null && predicted !== null ? predicted - actual : null;
    return {
      variant,
      participants: counts?.participants ?? null,
      conversions: counts?.conversions ?? null,
      actual,
      predicted,
      actual_non_conversion: actual === null ? null : 1 - actual,
      predicted_non_conversion: predicted === null ? null : 1 - predicted,
      signed_error: signed,
      absolute_error: signed === null ? null : Math.abs(signed),
      interval:
        counts && counts.participants > 0
          ? wilsonInterval(counts.conversions, counts.participants)
          : null,
    };
  });
  const [a, b] = arms,
    actual_lift =
      a.actual !== null && b.actual !== null ? b.actual - a.actual : null,
    predicted_lift =
      a.predicted !== null && b.predicted !== null
        ? b.predicted - a.predicted
        : null;
  const validated = arms.every(
    (a) => a.actual !== null && a.predicted !== null,
  );
  const actual_winner = winner(a.actual, b.actual),
    predicted_winner = winner(a.predicted, b.predicted);
  const lift_interval: [number, number] | null =
    actual_lift !== null && a.interval && b.interval
      ? [
          Math.max(
            -1,
            actual_lift -
              Math.hypot(b.actual! - b.interval[0], a.interval[1] - a.actual!),
          ),
          Math.min(
            1,
            actual_lift +
              Math.hypot(b.interval[1] - b.actual!, a.actual! - a.interval[0]),
          ),
        ]
      : null;
  return {
    methodology: "conversion-v2",
    validated,
    arms,
    mean_absolute_error: validated
      ? (a.absolute_error! + b.absolute_error!) / 2
      : null,
    mean_signed_error: validated
      ? (a.signed_error! + b.signed_error!) / 2
      : null,
    actual_lift,
    predicted_lift,
    actual_relative_lift: relativeLift(a.actual, b.actual),
    predicted_relative_lift: relativeLift(a.predicted, b.predicted),
    lift_error:
      actual_lift !== null && predicted_lift !== null
        ? Math.abs(predicted_lift - actual_lift)
        : null,
    actual_winner,
    predicted_winner,
    winner_agreement:
      actual_winner !== null && predicted_winner !== null
        ? actual_winner === predicted_winner
        : null,
    lift_interval,
    supported_winner: !lift_interval
      ? null
      : lift_interval[0] > 0
        ? "B"
        : lift_interval[1] < 0
          ? "A"
          : "inconclusive",
  };
}
