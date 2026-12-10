import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBenchmarks } from "../src/evaluation/benchmarks";
import { evaluateExperiment } from "../src/evaluation/metrics";
import { experiment, output, run } from "./evaluation-fixtures";
const metrics = evaluateExperiment(experiment, [
  output("A", 0.13),
  output("B", 0.17),
]);
test("benchmarks deduplicate repeated runs and rank only shared contexts", () => {
  const second = {
    ...experiment,
    id: "a0000000-0000-4000-8000-000000000003",
    occurred_on: "2026-10-12",
  };
  const runs = [
    run({ metrics, created_at: "2026-09-14T00:00:00Z" }),
    run({ metrics, id: "older", created_at: "2026-09-13T00:00:00Z" }),
    run({ metrics, id: "candidate", configuration_id: "candidate-v2" }),
    run({ metrics, id: "extra", experiment_id: second.id, snapshot: second }),
  ];
  const b = buildBenchmarks({ experiments: [experiment, second], runs });
  assert.equal(b.entries.length, 3);
  assert.equal(b.common_experiments, 1);
  assert.deepEqual(b.groups.map((g) => g.coverage).sort(), [1, 2]);
  assert.ok(b.groups.every((g) => g.comparable.evaluations === 1));
  assert.equal(b.trend.length, 2);
  assert.equal(
    b.entries.some((r) => r.id === "older"),
    false,
  );
});
test("different seeds, failed runs and prediction-only runs cannot improve ranking", () => {
  const b = buildBenchmarks({
    experiments: [experiment],
    runs: [
      run({ metrics }),
      run({
        id: "candidate",
        configuration_id: "candidate-v2",
        seed: 99,
        metrics,
      }),
      run({ id: "failed", status: "failed" }),
      run({
        id: "prediction",
        configuration_id: "tie",
        metrics: { ...metrics, validated: false, mean_absolute_error: null },
      }),
    ],
  });
  assert.equal(b.entries.length, 2);
  assert.equal(b.common_experiments, 0);
  assert.equal(b.excluded_prediction_only, 1);
  assert.ok(b.groups.every((g) => g.comparable.mean_absolute_error === null));
});
test("inclusive date and configuration filters scope aggregation consistently", () => {
  const base = { experiments: [experiment], runs: [run({ metrics })] };
  assert.equal(
    buildBenchmarks(base, { from: "2026-09-12", to: "2026-09-12" }).overall
      .evaluations,
    1,
  );
  assert.equal(
    buildBenchmarks(base, { from: "2026-10-01" }).overall.evaluations,
    0,
  );
  assert.equal(
    buildBenchmarks(base, { configurations: ["candidate-v2"] }).overall
      .evaluations,
    0,
  );
  const missing = buildBenchmarks(base, {
    configurations: ["reference-v1", "candidate-v2"],
  });
  assert.equal(missing.common_experiments, 0);
  assert.equal(
    missing.groups.find((g) => g.configuration_id === "candidate-v2")!.coverage,
    0,
  );
});
