import { createHash, randomUUID } from "node:crypto";
import { db } from "../lib/db";
import type {
  EvaluationOutput,
  EvaluationRun,
  ExperimentInput,
  ExperimentRecord,
  PlatformData,
} from "./domain";
import { parseExperiment } from "./schema";
import { enforceDemoCapacity } from "../lib/demo-limits";
import { getProvider } from "./providers";
export class ConflictError extends Error {
  constructor(
    message: string,
    public existingId?: string,
  ) {
    super(message);
  }
}
function stable(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  return `{${Object.entries(value)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`)
    .join(",")}}`;
}
export function fingerprint(input: ExperimentInput) {
  return createHash("sha256")
    .update(stable({ ...input, metadata: {} }))
    .digest("hex");
}
function fromRow(r: Record<string, unknown>): ExperimentRecord {
  return {
    ...(r.body as ExperimentInput),
    id: r.id as string,
    version: r.version as number,
    source: r.source as ExperimentRecord["source"],
    occurred_on: r.occurred_on as string,
    created_at: String(
      r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
    ),
  };
}
const experimentSelect =
  "SELECT id,version,name,body,fingerprint,source,created_at,occurred_on::text AS occurred_on FROM experiments";
export async function listExperiments() {
  return (
    await db.query(
      `${experimentSelect} ORDER BY occurred_on DESC,created_at DESC`,
    )
  ).rows.map(fromRow);
}
export async function findExperiment(id: string) {
  const row = (await db.query(`${experimentSelect} WHERE id=$1`, [id])).rows[0];
  return row ? fromRow(row) : null;
}
export async function saveExperiments(
  inputs: ExperimentInput[],
  source: ExperimentRecord["source"],
  ids?: string[],
) {
  const parsed = inputs.map(parseExperiment),
    client = await db.connect();
  try {
    await client.query("BEGIN");
    await enforceDemoCapacity(client, "experiments", parsed.length);
    const result: ExperimentRecord[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const input = parsed[i],
        id = ids?.[i] || randomUUID(),
        hash = fingerprint(input);
      const existing = (
        await client.query(
          "SELECT id FROM experiments WHERE fingerprint=$1 OR id=$2",
          [hash, id],
        )
      ).rows[0];
      if (existing) {
        if (source === "demo") {
          const r = (
            await client.query(`${experimentSelect} WHERE id=$1`, [existing.id])
          ).rows[0];
          result.push(fromRow(r));
          continue;
        }
        throw new ConflictError(
          `An identical experiment already exists: ${input.name}.`,
          existing.id,
        );
      }
      const date =
        input.end_date ||
        input.start_date ||
        new Date().toISOString().slice(0, 10);
      const row = (
        await client.query(
          `INSERT INTO experiments(id,name,body,fingerprint,source,occurred_on) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,version,name,body,fingerprint,source,created_at,occurred_on::text AS occurred_on`,
          [id, input.name, JSON.stringify(input), hash, source, date],
        )
      ).rows[0];
      result.push(fromRow(row));
    }
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    if ((error as { code?: string }).code === "23505")
      throw new ConflictError(
        "An identical experiment was saved by another request. Refresh experiments.",
      );
    throw error;
  } finally {
    client.release();
  }
}
function publicRun(
  row: Record<string, unknown>,
  outputs: EvaluationOutput[],
): EvaluationRun {
  const timestamp = (value: unknown) =>
    value instanceof Date ? value.toISOString() : value ? String(value) : null;
  return {
    id: row.id as string,
    experiment_id: row.experiment_id as string,
    configuration_id: row.configuration_id as string,
    seed: row.seed as number,
    provider_id: row.provider_id as string,
    provider_version: row.provider_version as string,
    status: row.status as EvaluationRun["status"],
    retry_of: row.retry_of as string | null,
    created_at: timestamp(row.created_at)!,
    started_at: timestamp(row.started_at),
    completed_at: timestamp(row.completed_at),
    metrics: row.metrics as EvaluationRun["metrics"],
    snapshot: row.snapshot as ExperimentRecord,
    outputs,
  };
}
export async function getEvaluation(id: string): Promise<EvaluationRun | null> {
  const row = (
    await db.query("SELECT * FROM evaluation_runs WHERE id=$1", [id])
  ).rows[0];
  if (!row) return null;
  const outputs = (
    await db.query(
      "SELECT variant_id,response,error,attempts,latency_ms,reused_from FROM evaluation_outputs WHERE run_id=$1 ORDER BY variant_id",
      [id],
    )
  ).rows as EvaluationOutput[];
  return publicRun(row, outputs);
}
export async function queueEvaluation(
  experimentId: string,
  configurationId: string,
  seed: number,
  requestKey: string,
  options?: { id?: string; retryOf?: string; providerId?: string },
) {
  const experiment = await findExperiment(experimentId);
  if (!experiment) return null;
  const provider = getProvider(options?.providerId),
    id = options?.id || randomUUID();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const replay = (
      await client.query(
        "SELECT id,experiment_id,configuration_id,seed FROM evaluation_runs WHERE request_key=$1 OR ($2::uuid IS NOT NULL AND retry_of=$2)",
        [requestKey, options?.retryOf || null],
      )
    ).rows[0];
    if (replay) {
      if (
        replay.experiment_id !== experimentId ||
        replay.configuration_id !== configurationId ||
        replay.seed !== seed
      )
        throw new ConflictError(
          "This request key already belongs to a different evaluation.",
        );
      await client.query("COMMIT");
      return replay.id as string;
    }
    await enforceDemoCapacity(client, "evaluation_runs", 1);
    await client.query(
      "INSERT INTO evaluation_runs(id,experiment_id,configuration_id,seed,provider_id,provider_version,snapshot,request_key,retry_of) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [
        id,
        experimentId,
        configurationId,
        seed,
        provider.id,
        provider.version,
        JSON.stringify(experiment),
        requestKey,
        options?.retryOf || null,
      ],
    );
    if (options?.retryOf)
      await client.query(
        `INSERT INTO evaluation_outputs(run_id,variant_id,response,error,attempts,latency_ms,reused_from) SELECT $1,variant_id,response,NULL,attempts,latency_ms,run_id FROM evaluation_outputs WHERE run_id=$2 AND error IS NULL ON CONFLICT DO NOTHING`,
        [id, options.retryOf],
      );
    await client.query("COMMIT");
    return id;
  } catch (error) {
    await client.query("ROLLBACK");
    if ((error as { code?: string }).code === "23505") {
      const replay = (
        await db.query(
          "SELECT id,experiment_id,configuration_id,seed FROM evaluation_runs WHERE request_key=$1 OR ($2::uuid IS NOT NULL AND retry_of=$2)",
          [requestKey, options?.retryOf || null],
        )
      ).rows[0];
      if (
        replay &&
        replay.experiment_id === experimentId &&
        replay.configuration_id === configurationId &&
        replay.seed === seed
      )
        return replay.id as string;
      throw new ConflictError(
        "An evaluation with this request key already exists.",
      );
    }
    throw error;
  } finally {
    client.release();
  }
}
export async function platformData(): Promise<PlatformData> {
  const [experiments, runs, outputs] = await Promise.all([
    listExperiments(),
    db.query("SELECT * FROM evaluation_runs ORDER BY created_at DESC"),
    db.query(
      "SELECT run_id,variant_id,response,error,attempts,latency_ms,reused_from FROM evaluation_outputs",
    ),
  ]);
  return {
    experiments,
    runs: runs.rows.map((row) =>
      publicRun(
        row,
        outputs.rows.filter((o) => o.run_id === row.id),
      ),
    ),
  };
}

export async function experimentDetailData(id: string) {
  const experiment = await findExperiment(id);
  if (!experiment) return null;
  const rows = (
    await db.query(
      "SELECT * FROM evaluation_runs WHERE experiment_id=$1 ORDER BY created_at DESC",
      [id],
    )
  ).rows;
  const outputs = rows.length
    ? (
        await db.query(
          "SELECT run_id,variant_id,response,error,attempts,latency_ms,reused_from FROM evaluation_outputs WHERE run_id=ANY($1::uuid[])",
          [rows.map((r) => r.id)],
        )
      ).rows
    : [];
  return {
    experiment,
    runs: rows.map((row) =>
      publicRun(
        row,
        outputs.filter((o) => o.run_id === row.id),
      ),
    ),
  };
}
