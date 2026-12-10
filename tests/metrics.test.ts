import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateMetrics, wilsonInterval } from "../src/lib/metrics";
import type { Customer, Simulation } from "../src/lib/types";
const rows: Customer[] = (
  [
    { variant: "A", converted: 0 },
    { variant: "A", converted: 1 },
    { variant: "B", converted: 1 },
    { variant: "B", converted: 1 },
  ] as const
).map((r, i) => ({
  ...r,
  customer_id: String(i),
  question: "Would you purchase?",
  customer_response: "Observed answer",
  input: "",
}));
const simulation = (
  variant: "A" | "B",
  converted_count: number,
  population_size = 100,
): Simulation => ({
  variant,
  converted_count,
  not_converted_count: population_size - converted_count,
  population_size,
  error: null,
  attempts: 1,
  latency_ms: 1,
});
const near = (a: number | null, b: number) =>
  assert.ok(a !== null && Math.abs(a - b) < 1e-9, `${a} should equal ${b}`);
test("different population sizes use their own denominators and preserve counts", () => {
  const m = calculateMetrics(rows, [
    simulation("A", 30),
    simulation("B", 140, 200),
  ]);
  near(m.variants[0].actual, 0.5);
  near(m.variants[0].simulated, 0.3);
  near(m.variants[1].actual, 1);
  near(m.variants[1].simulated, 0.7);
  assert.equal(m.variants[0].nonConversions, 1);
  assert.equal(m.variants[1].simulatedNonConversions, 60);
  near(m.variants[1].simulatedNotConverted, 0.3);
  near(m.meanError, 0.25);
  near(m.actualLift, 0.5);
  near(m.simulatedLift, 0.4);
  near(m.liftError, 0.1);
  assert.deepEqual(m.observed, {
    n: 4,
    conversions: 3,
    nonConversions: 1,
    rate: 0.75,
    nonConversionRate: 0.25,
  });
  assert.equal(m.simulatedPopulation, 300);
  assert.equal(m.agreement, true);
});
test("failed simulations withhold affected rates and lift without changing actual outcomes", () => {
  const failed: Simulation = {
    variant: "A",
    population_size: null,
    converted_count: null,
    not_converted_count: null,
    error: "Timed out",
    latency_ms: 1,
    attempts: 3,
  };
  const m = calculateMetrics(rows, [failed, simulation("B", 70)]);
  assert.equal(m.variants[0].simulated, null);
  assert.equal(m.variants[0].simulatedNotConverted, null);
  assert.equal(m.meanError, null);
  assert.equal(m.simulatedLift, null);
  assert.equal(m.agreement, null);
  near(m.variants[0].actual, 0.5);
  assert.equal(m.observed.conversions, 3);
});
test("pending, zero-conversion, all-conversion and tied populations are handled", () => {
  const pending = calculateMetrics(rows, []);
  assert.equal(pending.simulatedPopulation, 0);
  assert.equal(pending.meanError, null);
  const m = calculateMetrics(rows, [simulation("A", 0), simulation("B", 100)]);
  assert.equal(m.variants[0].simulated, 0);
  assert.equal(m.variants[1].simulatedNotConverted, 0);
  assert.equal(
    calculateMetrics(rows, [simulation("A", 50), simulation("B", 50)])
      .agreement,
    false,
  );
});
test("unequal observed arms do not average their rates to invent an overall rate", () => {
  const unequal = [...rows, { ...rows[0], customer_id: "extra" }];
  const m = calculateMetrics(unequal, [
    simulation("A", 30),
    simulation("B", 70),
  ]);
  near(m.observed.rate, 3 / 5);
  near(m.variants[0].actual, 1 / 3);
});
test("Wilson intervals remain bounded for no conversions and all conversions", () => {
  const zero = wilsonInterval(0, 100),
    all = wilsonInterval(100, 100);
  assert.ok(zero[0] >= 0 && zero[1] > 0.03 && zero[1] < 0.04);
  assert.ok(all[0] > 0.96 && all[1] <= 1);
  const lift = calculateMetrics(rows, [
    simulation("A", 50),
    simulation("B", 70),
  ]).liftInterval;
  assert.ok(lift[0] <= 0.5 && lift[1] >= 0.5);
});
