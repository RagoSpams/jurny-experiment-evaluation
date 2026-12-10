import { test } from "node:test";
import assert from "node:assert/strict";
import {
  predict,
  predictWithRetry,
  simulationResponseSchema,
} from "../src/lib/blackbox";
const request = {
  request_id: "run:A",
  variant: "A" as const,
  scenario: "A shopper considers a product with a shipping fee.",
  audience: "Online shoppers",
  population_size: 100,
};
test("stub returns independent deterministic synthetic population counts", async () => {
  const [a, b] = await Promise.all([
    predict(request, "stub"),
    predict({ ...request, request_id: "another-run", variant: "B" }, "stub"),
  ]);
  assert.deepEqual(
    a,
    b,
    "Relabeling the same scenario must not change its behavior",
  );
  assert.equal(a.converted_count + a.not_converted_count, 100);
});
test("failed simulation retries three times without fabricating non-conversions", async () => {
  const result = await predictWithRetry(
    { ...request, scenario: "[stub:timeout]" },
    "stub",
  );
  assert.equal(result.converted_count, null);
  assert.equal(result.not_converted_count, null);
  assert.equal(result.attempts, 3);
  assert.match(result.error || "", /timed out/);
});
test("response validation rejects impossible, fractional, negative and nonfinite counts", () => {
  for (const converted_count of [-1, 1.5, 101, NaN, Infinity])
    assert.equal(
      simulationResponseSchema.safeParse({
        population_size: 100,
        converted_count,
        not_converted_count: 100 - converted_count,
      }).success,
      false,
    );
  assert.equal(
    simulationResponseSchema.safeParse({
      population_size: 100,
      converted_count: 30,
      not_converted_count: 60,
    }).success,
    false,
  );
});
test("HTTP contract excludes customer responses, outcomes, IDs and observed rates", async () => {
  const original = globalThis.fetch,
    previousUrl = process.env.BLACKBOX_URL;
  process.env.BLACKBOX_URL = "https://test.invalid/simulate";
  let received: Record<string, unknown> = {};
  try {
    globalThis.fetch = (async (_url, init) => {
      received = JSON.parse(String(init?.body));
      assert.equal(
        (init?.headers as Record<string, string>)["Idempotency-Key"],
        request.request_id,
      );
      return Response.json({
        population_size: 100,
        converted_count: 32,
        not_converted_count: 68,
      });
    }) as typeof fetch;
    const augmented = {
      ...request,
      converted: 1,
      customer_response: "I purchased",
      customer_id: "secret",
      actual_rate: 0.9,
    };
    assert.equal((await predict(augmented, "http")).converted_count, 32);
    assert.deepEqual(
      Object.keys(received).sort(),
      [
        "request_id",
        "variant",
        "scenario",
        "audience",
        "population_size",
      ].sort(),
    );
    globalThis.fetch = (async () =>
      Response.json({
        population_size: 50,
        converted_count: 20,
        not_converted_count: 30,
      })) as typeof fetch;
    await assert.rejects(() => predict(request, "http"), /population size/);
  } finally {
    globalThis.fetch = original;
    if (previousUrl === undefined) delete process.env.BLACKBOX_URL;
    else process.env.BLACKBOX_URL = previousUrl;
  }
});
