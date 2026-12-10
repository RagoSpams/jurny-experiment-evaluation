import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildProviderRequest,
  executeSimulation,
  HttpProvider,
  StubProvider,
} from "../src/evaluation/providers";
import { experiment, run } from "./evaluation-fixtures";
const request = buildProviderRequest(experiment, run(), "A");
test("provider request construction isolates every human outcome and raw metadata field", () => {
  const poisoned = {
    ...experiment,
    actual_rate: 0.99,
    observed_winner: "A",
    customer_response: "Purchased",
    metadata: { secret: "actual human response" },
    variant_a: {
      ...experiment.variant_a,
      actual: { participants: 999, conversions: 998 },
    },
  };
  const safe = buildProviderRequest(poisoned, run(), "A");
  assert.deepEqual(safe, request);
  const json = JSON.stringify(safe);
  for (const key of [
    "actual",
    "participants",
    "conversions",
    "observed_winner",
    "customer_response",
    "metadata",
    "998",
  ])
    assert.equal(json.includes(key), false);
});
test("stub is reproducible and every required fixture is independent of ground truth", async () => {
  const provider = new StubProvider(),
    signal = AbortSignal.timeout(5000);
  const first = await provider.simulate(request, { attempt: 1, signal });
  const second = await provider.simulate(request, { attempt: 1, signal });
  assert.deepEqual(first, second);
  assert.equal(first.metadata.mock, true);
  assert.equal(first.predicted_rate, 0.13);
  const value = async (configuration_id: string) =>
    await executeSimulation(
      provider,
      { ...request, configuration_id },
      { timeoutMs: 5000, backoffMs: 0 },
    );
  assert.ok(
    (await value("overpredict")).response!.predicted_rate >
      first.predicted_rate,
  );
  assert.ok(
    (await value("underpredict")).response!.predicted_rate <
      first.predicted_rate,
  );
  assert.equal((await value("wrong-winner")).response!.predicted_rate, 0.17);
  assert.equal((await value("tie")).response!.predicted_rate, 0.2);
  assert.equal((await value("timeout")).attempts, 3);
  assert.equal((await value("failure")).error!.code, "PROVIDER_FAILURE");
  assert.equal((await value("transient")).attempts, 2);
  assert.equal((await value("failure-once")).response, null);
  const retried = await executeSimulation(provider, {
    ...request,
    configuration_id: "failure-once",
    retry_of: run().id,
  });
  assert.equal(retried.error, null);
});
test("HTTP provider uses a safe replaceable contract, stable idempotency and rate validation", async () => {
  const original = globalThis.fetch;
  let payload: unknown;
  try {
    globalThis.fetch = (async (_url, init) => {
      payload = JSON.parse(String(init?.body));
      assert.equal(
        (init?.headers as Record<string, string>)["Idempotency-Key"],
        request.request_id,
      );
      return Response.json({
        run_id: request.run_id,
        variant_id: "A",
        configuration_id: request.configuration_id,
        predicted_rate: 0.13,
        non_conversion_rate: 0.87,
        status: "completed",
        provider_version: "external-example-v1",
        metadata: { mock: false },
      });
    }) as typeof fetch;
    const result = await executeSimulation(
      new HttpProvider("https://test.invalid"),
      request,
    );
    assert.deepEqual(payload, request);
    assert.equal(result.response!.predicted_rate, 0.13);
    assert.equal(result.response!.metadata.mock, false);
    globalThis.fetch = (async () =>
      Response.json({ predicted_rate: 1.5 })) as typeof fetch;
    const invalid = await executeSimulation(
      new HttpProvider("https://test.invalid"),
      request,
    );
    assert.equal(invalid.error!.code, "INVALID_RESPONSE");
    assert.equal(invalid.attempts, 1);
  } finally {
    globalThis.fetch = original;
  }
});
test("actual request timeouts are bounded and do not fabricate a rate", async () => {
  const result = await executeSimulation(new StubProvider(), request, {
    timeoutMs: 1,
    backoffMs: 0,
  });
  assert.equal(result.attempts, 3);
  assert.equal(result.error!.code, "TIMEOUT");
  assert.equal(result.response, null);
});
