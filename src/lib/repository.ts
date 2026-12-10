import { randomUUID } from "node:crypto";
import { enforceDemoCapacity, hostedDemo, DemoLimitError } from "./demo-limits";
import { db } from "./db";
import { adapterVersion } from "./blackbox";
import { calculateMetrics } from "./metrics";
import { experimentSchema } from "./experiment";
import type {
  Customer,
  Dataset,
  ExperimentSetup,
  ObservedCustomer,
  Run,
  RunConfig,
  RunDetail,
  Simulation,
} from "./types";
export async function listDatasets(): Promise<Dataset[]> {
  return (await db.query("SELECT * FROM datasets ORDER BY created_at DESC"))
    .rows;
}
export async function saveDataset(
  name: string,
  rows: Customer[],
  source: "upload" | "sample",
  id = randomUUID(),
) {
  if (hostedDemo() && rows.length > 1000)
    throw new DemoLimitError(
      "Hosted fictional customer datasets are limited to 1,000 rows.",
    );
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await enforceDemoCapacity(client, "datasets", 1);
    const inserted = await client.query(
      "INSERT INTO datasets(id,name,row_count,source) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING RETURNING *",
      [id, name, rows.length, source],
    );
    if (inserted.rowCount)
      await client.query(
        `INSERT INTO customers(dataset_id,customer_id,variant,question,customer_response,input,converted,ordinal)
      SELECT $1,x.customer_id,x.variant,x.question,x.customer_response,x.input,x.converted,x.ordinal FROM jsonb_to_recordset($2::jsonb)
      AS x(customer_id text,variant text,question text,customer_response text,input text,converted smallint,ordinal int)`,
        [id, JSON.stringify(rows.map((row, ordinal) => ({ ...row, ordinal })))],
      );
    const dataset =
      inserted.rows[0] ||
      (await client.query("SELECT * FROM datasets WHERE id=$1", [id])).rows[0];
    await client.query("COMMIT");
    return dataset as Dataset;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
export async function datasetPreview(id: string) {
  const [dataset, preview, questions] = await Promise.all([
    db.query("SELECT * FROM datasets WHERE id=$1", [id]),
    db.query(
      "SELECT customer_id,variant,question,customer_response,input,converted FROM customers WHERE dataset_id=$1 ORDER BY ordinal LIMIT 8",
      [id],
    ),
    db.query(
      "SELECT DISTINCT ON (variant) variant,question FROM customers WHERE dataset_id=$1 ORDER BY variant,ordinal",
      [id],
    ),
  ]);
  return dataset.rows[0]
    ? {
        dataset: dataset.rows[0] as Dataset,
        preview: preview.rows as Customer[],
        questions: Object.fromEntries(
          questions.rows.map((r) => [r.variant, r.question]),
        ),
      }
    : null;
}
const runSelect = `SELECT r.id,r.dataset_id,r.name,r.status,r.created_at,r.completed_at,r.config,d.name AS dataset_name,d.row_count,d.source,
  (SELECT count(*)::int FROM simulations s WHERE s.run_id=r.id) AS processed,
  (SELECT count(*)::int FROM simulations s WHERE s.run_id=r.id AND s.error IS NOT NULL) AS failures
  FROM runs r JOIN datasets d ON d.id=r.dataset_id`;
export async function listRuns(): Promise<Run[]> {
  return (
    await db.query(
      `${runSelect} WHERE r.config->>'evaluationType'='population' ORDER BY r.created_at DESC LIMIT 100`,
    )
  ).rows;
}
export async function createRun(
  datasetId: string,
  name: string,
  setup: ExperimentSetup,
  options?: { id?: string; mode?: "stub" },
) {
  const id = options?.id || randomUUID();
  const mode = options?.mode || process.env.BLACKBOX_MODE || "stub";
  if (mode !== "stub" && mode !== "http")
    throw new Error("Unsupported BLACKBOX_MODE.");
  const config: RunConfig = {
    ...experimentSchema.parse(setup),
    mode,
    adapterVersion,
    evaluationType: "population",
  };
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const replay = await client.query("SELECT id FROM runs WHERE id=$1", [id]);
    if (replay.rowCount) {
      await client.query("COMMIT");
      return id;
    }
    await enforceDemoCapacity(client, "runs", 1);
    const result = await client.query(
      "INSERT INTO runs(id,dataset_id,name,config) SELECT $1,id,$3,$4 FROM datasets WHERE id=$2 ON CONFLICT(id) DO NOTHING RETURNING id",
      [id, datasetId, name, JSON.stringify(config)],
    );
    await client.query("COMMIT");
    return result.rows[0]?.id || null;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function runDetail(id: string): Promise<RunDetail | null> {
  const result = await db.query(
    `${runSelect} WHERE r.id=$1 AND r.config->>'evaluationType'='population'`,
    [id],
  );
  if (!result.rows[0]) return null;
  const run = result.rows[0] as Run;
  const [observed, synthetic] = await Promise.all([
    db.query(
      "SELECT id,customer_id,variant,question,customer_response,input,converted FROM customers WHERE dataset_id=$1 ORDER BY ordinal",
      [run.dataset_id],
    ),
    db.query(
      "SELECT variant,population_size,converted_count,not_converted_count,error,latency_ms,attempts FROM simulations WHERE run_id=$1 ORDER BY variant",
      [id],
    ),
  ]);
  const customers = observed.rows as ObservedCustomer[],
    simulations = synthetic.rows as Simulation[];
  return {
    run,
    customers,
    simulations,
    metrics: calculateMetrics(customers, simulations),
  };
}
