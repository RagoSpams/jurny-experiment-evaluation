import assert from "node:assert/strict";
import { parse } from "csv-parse/sync";
import { demoExperiment } from "../src/lib/experiment";
const base = process.env.APP_URL || "http://127.0.0.1:3001";
if ((process.env.BLACKBOX_MODE || "stub") !== "stub")
  throw new Error("Smoke test requires stub mode.");
async function json(path: string, body?: unknown) {
  const response = await fetch(
    `${base}${path}`,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  return { response, data: await response.json() };
}
const csv =
  'customer_id,variant,question,customer_response,converted\na1,A,Shipping fee?,Purchased,1\na2,A,Shipping fee?,Left site,0\nb1,B,Free shipping?,"=SUM(1,2)",1\nb2,B,Free shipping?,Left site,0';
const invalid = await json("/api/datasets?preview=true", {
  name: "Invalid fixture",
  csv: "customer_id,variant,input,converted\nx,A,context,1\nx,B,context,0",
});
assert.equal(invalid.response.status, 400);
assert.match(invalid.data.error, /duplicate/);
const before = (await json("/api/datasets")).data.length;
const validation = await json("/api/datasets?preview=true", {
  name: "Smoke fixture",
  csv,
});
assert.equal(validation.data.row_count, 4);
assert.deepEqual(validation.data.counts, { A: 2, B: 2 });
assert.equal(
  (await json("/api/datasets")).data.length,
  before,
  "Preview must not persist data",
);
const upload = await json("/api/datasets", {
  name: "Population integration fixture",
  csv,
});
assert.equal(upload.response.status, 201);
const setup = {
  ...demoExperiment,
  scenario_a: "[stub:timeout]",
  population_size: 100,
};
const queued = await json("/api/runs", {
  dataset_id: upload.data.dataset.id,
  name: "Population retry verification",
  ...setup,
});
assert.equal(queued.response.status, 201);
let detail;
for (let i = 0; i < 120; i++) {
  detail = (await json(`/api/runs/${queued.data.id}`)).data;
  if (!["queued", "running"].includes(detail.run.status)) break;
  await new Promise((resolve) => setTimeout(resolve, 250));
}
assert.equal(detail.run.status, "partial");
assert.equal(detail.run.processed, 2);
assert.equal(detail.run.failures, 1);
assert.equal(detail.metrics.variants[0].simulated, null);
assert.equal(detail.metrics.simulatedLift, null);
assert.equal(detail.metrics.variants[1].actual, 0.5);
assert.equal(detail.metrics.variants[1].simulationN, 100);
assert.equal(detail.simulations[0].attempts, 3);
assert.equal(detail.customers[2].customer_response, "=SUM(1,2)");
const exported = await fetch(`${base}/api/runs/${queued.data.id}/export`);
const records = parse(await exported.text(), { columns: true }) as Record<
  string,
  string
>[];
assert.equal(records.length, 4);
assert.equal(records[3].population_size, "100");
const customerCsv = await fetch(
  `${base}/api/runs/${queued.data.id}/export?kind=customers`,
);
const customerRecords = parse(await customerCsv.text(), {
  columns: true,
}) as Record<string, string>[];
assert.equal(customerRecords[2].customer_response, "'=SUM(1,2)");
const demo1 = await json("/api/demo", {}),
  demo2 = await json("/api/demo", {});
assert.equal(demo1.data.id, demo2.data.id);
assert.equal(demo1.data.dataset.id, demo2.data.dataset.id);
const demoCsv = parse(await (await fetch(`${base}/api/demo`)).text(), {
  columns: true,
}) as Record<string, string>[];
assert.equal(demoCsv.length, 240);
assert.equal(
  demoCsv.filter((r) => r.variant === "A" && r.converted === "1").length,
  42,
);
assert.equal(
  demoCsv.filter((r) => r.variant === "B" && r.converted === "1").length,
  60,
);
assert.equal((await json("/api/runs/not-a-uuid")).response.status, 400);
assert.equal(
  (await json("/api/runs/00000000-0000-4000-8000-000000000000")).response
    .status,
  404,
);
assert.equal(
  (
    await json("/api/runs", {
      dataset_id: upload.data.dataset.id,
      name: "Invalid population",
      ...setup,
      population_size: 0,
    })
  ).response.status,
  400,
);
console.log(
  "PASS: real DB upload/preview, population denominator, retries, partial-rate suppression, both CSV exports, demo idempotence and invalid requests.",
);
console.log(`Fixture run ${queued.data.id}`);
