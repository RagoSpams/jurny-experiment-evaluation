import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { demoInputs } from "../src/evaluation/fixtures";
import { db } from "../src/lib/db";
const base = process.env.APP_URL || "http://127.0.0.1:3001";
async function call(path: string, body?: unknown) {
  const response = await fetch(
    base + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  return { status: response.status, data: await response.json() };
}
async function complete(id: string) {
  for (let i = 0; i < 120; i++) {
    const { data } = await call(`/api/evaluations/${id}`);
    if (!["queued", "running"].includes(data.status)) return data;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Worker did not complete within 30 seconds.");
}
try {
  const input = {
    ...demoInputs()[0],
    name: `Aggregate integration ${randomUUID()}`,
  };
  const invalid = await call("/api/experiments", {
    ...input,
    variant_a: {
      ...input.variant_a,
      actual: { participants: 10, conversions: 11 },
    },
  });
  assert.equal(invalid.status, 400);
  const preview = await call("/api/experiments/import?preview=true", {
    format: "json",
    contents: JSON.stringify([input]),
  });
  assert.equal(preview.status, 200);
  const saved = await call("/api/experiments", input);
  assert.equal(saved.status, 201);
  const experiment = saved.data.experiment;
  assert.equal((await call("/api/experiments", input)).status, 409);
  const requestKey = randomUUID(),
    command = {
      configuration_id: "reference-v1",
      seed: 42,
      request_key: requestKey,
    };
  const [first, duplicate] = await Promise.all([
    call(`/api/experiments/${experiment.id}`, command),
    call(`/api/experiments/${experiment.id}`, command),
  ]);
  assert.equal(first.status, 201);
  assert.equal(first.data.id, duplicate.data.id);
  assert.equal(
    (
      await call(`/api/experiments/${experiment.id}`, {
        ...command,
        configuration_id: "candidate-v2",
      })
    ).status,
    409,
  );
  const done = await complete(first.data.id);
  assert.equal(done.status, "completed");
  assert.equal(done.metrics.validated, true);
  assert.ok(Math.abs(done.metrics.mean_absolute_error - 0.01) < 1e-10);
  assert.equal(done.outputs.length, 2);
  const report = await fetch(
    `${base}/api/evaluations/${done.id}/export?format=json`,
  );
  assert.equal((await report.json()).mock, true);
  const failure = await call(`/api/experiments/${experiment.id}`, {
    ...command,
    configuration_id: "failure-once",
    request_key: randomUUID(),
  });
  const failed = await complete(failure.data.id);
  assert.equal(failed.status, "failed");
  const [retry1, retry2] = await Promise.all([
    call(`/api/evaluations/${failed.id}/retry`, {}),
    call(`/api/evaluations/${failed.id}/retry`, {}),
  ]);
  assert.equal(retry1.data.id, retry2.data.id);
  const recovered = await complete(retry1.data.id);
  assert.equal(recovered.status, "completed");
  assert.equal(recovered.retry_of, failed.id);
  assert.equal(
    (await call(`/api/evaluations/${done.id}/retry`, {})).status,
    409,
  );
  // Simulate an interrupted worker with a durable A result and an expired lease.
  const recoveredId = randomUUID(),
    client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO evaluation_runs(id,experiment_id,configuration_id,seed,provider_id,provider_version,status,snapshot,request_key,lease,heartbeat_at) VALUES($1,$2,'reference-v1',42,'stub','aggregate-stub-v1','running',$3,$4,$5,now()-interval '100 seconds')",
      [
        recoveredId,
        experiment.id,
        JSON.stringify(experiment),
        randomUUID(),
        randomUUID(),
      ],
    );
    await client.query(
      "INSERT INTO evaluation_outputs(run_id,variant_id,response,attempts,latency_ms) VALUES($1,'A',$2,1,7)",
      [
        recoveredId,
        JSON.stringify({ ...done.outputs[0].response, run_id: recoveredId }),
      ],
    );
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  const resumed = await complete(recoveredId);
  assert.equal(resumed.status, "completed");
  assert.equal(resumed.outputs.length, 2);
  assert.equal(
    resumed.outputs.find((o: { variant_id: string }) => o.variant_id === "A")
      .latency_ms,
    7,
  );
  const noTruth = await call("/api/experiments", {
    ...input,
    name: `Prediction-only integration ${randomUUID()}`,
    variant_a: { ...input.variant_a, actual: null },
    variant_b: { ...input.variant_b, actual: null },
  });
  const predicted = await call(
    `/api/experiments/${noTruth.data.experiment.id}`,
    { ...command, request_key: randomUUID() },
  );
  const only = await complete(predicted.data.id);
  assert.equal(only.metrics.validated, false);
  assert.equal(only.metrics.mean_absolute_error, null);
  console.log(
    "PASS: aggregate validation, import preview, duplicate prevention, concurrent run idempotency, 1 pp formula, report export, concurrent retry idempotency, successful retry, expired-lease recovery and prediction-only exclusion.",
  );
  console.log(`Persistence fixture: ${experiment.id} / ${done.id}`);
} finally {
  await db.end();
}
