import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { adapterVersion } from "../src/lib/blackbox";
import { demoExperiment } from "../src/lib/experiment";
import { DEMO_DATASET_ID } from "../src/lib/demo";

const base = process.env.APP_URL || "http://127.0.0.1:3001";
const id = randomUUID();
try {
  // Create only this test's run. An expired lease represents an interrupted worker.
  const config = {
    ...demoExperiment,
    population_size: 100,
    mode: "stub",
    adapterVersion,
    evaluationType: "population",
  };
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO runs(id,dataset_id,name,status,config,lease,heartbeat_at) VALUES($1,$2,$3,'running',$4,$5,now()-interval '100 seconds')",
      [
        id,
        DEMO_DATASET_ID,
        "Worker recovery verification",
        JSON.stringify(config),
        randomUUID(),
      ],
    );
    await client.query(
      "INSERT INTO simulations(run_id,variant,population_size,converted_count,not_converted_count,error,attempts,latency_ms) VALUES($1,'A',100,32,68,NULL,1,7)",
      [id],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  let result;
  for (let i = 0; i < 100; i++) {
    const response = await fetch(`${base}/api/runs/${id}`);
    assert.ok(response.ok);
    result = await response.json();
    if (!["running", "queued"].includes(result.run.status)) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.equal(result.run.status, "completed");
  assert.equal(result.run.processed, 2);
  assert.equal(result.simulations.length, 2);
  const a = result.simulations.find(
    (s: { variant: string }) => s.variant === "A",
  );
  assert.equal(a.converted_count, 32);
  assert.equal(
    a.latency_ms,
    7,
    "Persisted variant A must be preserved, not simulated again",
  );
  assert.equal(
    result.simulations.find((s: { variant: string }) => s.variant === "B")
      .population_size,
    100,
  );
  console.log(
    "PASS: expired lease reclaimed; persisted A preserved; B completed; exactly two results saved.",
  );
  console.log(`Recovery fixture run ${id}`);
} finally {
  await db.end();
}
