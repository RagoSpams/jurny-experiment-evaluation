import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.APP_URL || "http://127.0.0.1:3020";
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base))
  throw new Error("Restart check is restricted to this local Docker demo.");
const path = "/api/evaluations/d7a0e001-1000-4000-8000-000000000101";
const before = await (await fetch(base + path)).json();
assert.equal(before.status, "completed");
console.log(
  "Restarting only this Compose project's db, web and worker services.",
);
execFileSync(
  "docker",
  ["compose", "--profile", "app", "restart", "db", "web", "worker"],
  { stdio: "inherit", windowsHide: true },
);
let after;
for (let i = 0; i < 60; i++) {
  try {
    const response = await fetch(base + path, {
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok) {
      after = await response.json();
      break;
    }
  } catch {
    /* Services can be briefly unavailable during restart. */
  }
  await new Promise((resolve) => setTimeout(resolve, 500));
}
assert.ok(after, "Services did not recover after restart.");
assert.equal(after.id, before.id);
assert.deepEqual(after.metrics, before.metrics);
assert.deepEqual(after.snapshot, before.snapshot);
assert.deepEqual(after.outputs, before.outputs);
const platform = await (await fetch(base + "/api/platform")).json();
const result = {
  passed: true,
  url: base,
  restarted_services: ["db", "web", "worker"],
  persisted_run: after.id,
  experiments: platform.experiments.length,
  exact_snapshot_metrics_outputs_preserved: true,
  checked_at_utc: new Date().toISOString(),
};
await writeFile(
  "submission/restart-results.json",
  JSON.stringify(result, null, 2),
);
console.log(
  "PASS: web/worker/PostgreSQL restart preserved exact experiment snapshot, metrics and outputs.",
);
