import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateExperiment,
  observedRate,
  relativeLift,
  winner,
} from "../src/evaluation/metrics";
import { experiment, output } from "./evaluation-fixtures";
const close = (actual: number | null, expected: number) =>
  assert.ok(
    actual !== null && Math.abs(actual - expected) < 1e-10,
    `${actual} != ${expected}`,
  );
test("specified 12/16 versus 13/17 example satisfies every conversion and lift formula", () => {
  const m = evaluateExperiment(experiment, [
    output("A", 0.13),
    output("B", 0.17),
  ]);
  assert.equal(m.validated, true);
  close(m.arms[0].actual, 0.12);
  close(m.arms[1].actual, 0.16);
  close(m.arms[0].predicted, 0.13);
  close(m.arms[1].predicted, 0.17);
  close(m.arms[0].actual_non_conversion, 0.88);
  close(m.arms[1].predicted_non_conversion, 0.83);
  close(m.arms[0].absolute_error, 0.01);
  close(m.arms[1].absolute_error, 0.01);
  close(m.mean_absolute_error, 0.01);
  close(m.mean_signed_error, 0.01);
  close(m.actual_lift, 0.04);
  close(m.predicted_lift, 0.04);
  close(m.actual_relative_lift, 1 / 3);
  close(m.predicted_relative_lift, 4 / 13);
  close(m.lift_error, 0);
  assert.equal(m.actual_winner, "B");
  assert.equal(m.predicted_winner, "B");
  assert.equal(m.winner_agreement, true);
  assert.equal(m.supported_winner, "B");
  assert.ok(m.lift_interval![0] > 0);
});
test("underprediction is negative signed error; incorrect winner does not count as agreement", () => {
  const m = evaluateExperiment(experiment, [
    output("A", 0.15),
    output("B", 0.05),
  ]);
  close(m.arms[0].signed_error, 0.03);
  close(m.arms[1].signed_error, -0.11);
  close(m.mean_signed_error, -0.04);
  assert.equal(m.predicted_winner, "A");
  assert.equal(m.winner_agreement, false);
  close(m.lift_error, 0.14);
});
test("missing ground truth remains prediction-only with no fabricated accuracy", () => {
  const m = evaluateExperiment(
    {
      ...experiment,
      variant_a: { ...experiment.variant_a, actual: null },
      variant_b: { ...experiment.variant_b, actual: null },
    },
    [output("A", 0.13), output("B", 0.17)],
  );
  assert.equal(m.validated, false);
  assert.equal(m.mean_absolute_error, null);
  assert.equal(m.arms[0].actual, null);
  assert.equal(m.arms[0].interval, null);
  assert.equal(m.actual_lift, null);
  assert.equal(m.actual_relative_lift, null);
  assert.equal(m.actual_winner, null);
  assert.equal(m.winner_agreement, null);
  assert.equal(m.supported_winner, null);
  close(m.predicted_lift, 0.04);
});
test("ties, zero baseline and zero denominators have defined behavior", () => {
  const zero = {
    ...experiment,
    variant_a: {
      ...experiment.variant_a,
      actual: { participants: 100, conversions: 0 },
    },
    variant_b: {
      ...experiment.variant_b,
      actual: { participants: 100, conversions: 0 },
    },
  };
  const m = evaluateExperiment(zero, [output("A", 0), output("B", 0)]);
  assert.equal(m.actual_winner, "tie");
  assert.equal(m.predicted_winner, "tie");
  assert.equal(m.winner_agreement, true);
  assert.equal(m.actual_relative_lift, null);
  assert.equal(m.predicted_relative_lift, null);
  assert.equal(m.supported_winner, "inconclusive");
  assert.equal(observedRate({ participants: 0, conversions: 0 }), null);
  assert.equal(relativeLift(0, 0.1), null);
  assert.equal(winner(null, 0.2), null);
});
test("pending/failed arms suppress complete-evaluation metrics but preserve known data", () => {
  const m = evaluateExperiment(experiment, [output("A", 0.13)]);
  assert.equal(m.validated, false);
  assert.equal(m.mean_absolute_error, null);
  assert.equal(m.predicted_lift, null);
  close(m.arms[0].absolute_error, 0.01);
  close(m.arms[1].actual, 0.16);
});
test("invalid rates and counts are rejected and all-conversion intervals are bounded", () => {
  for (const rate of [-0.1, 1.1, NaN, Infinity])
    assert.throws(
      () => evaluateExperiment(experiment, [output("A", rate)]),
      /Predicted rate/,
    );
  assert.throws(
    () => observedRate({ participants: 5, conversions: 6 }),
    /Invalid/,
  );
  assert.throws(
    () => observedRate({ participants: -1, conversions: 0 }),
    /Invalid/,
  );
  const m = evaluateExperiment(
    {
      ...experiment,
      variant_a: {
        ...experiment.variant_a,
        actual: { participants: 10, conversions: 10 },
      },
    },
    [output("A", 1), output("B", 0.17)],
  );
  assert.equal(m.arms[0].actual_non_conversion, 0);
  assert.ok(m.arms[0].interval![1] <= 1);
});
