import { randomUUID } from "node:crypto";
import { db } from "../lib/db";
import {
  buildProviderRequest,
  executeSimulation,
  getProvider,
  ProviderError,
} from "./providers";
import { getEvaluation } from "./repository";
import { evaluateExperiment } from "./metrics";
import type { EvaluationRun } from "./domain";
export async function processEvaluationJob(runId?: string): Promise<boolean> {
  const lease = randomUUID();
  const row = (
    await db.query(
      `UPDATE evaluation_runs SET status='running',lease=$1,heartbeat_at=now(),started_at=coalesce(started_at,now()) WHERE id=(SELECT id FROM evaluation_runs WHERE ($2::uuid IS NULL OR id=$2) AND (status='queued' OR(status='running' AND heartbeat_at<now()-interval '90 seconds')) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,
      [lease, runId || null],
    )
  ).rows[0] as EvaluationRun | undefined;
  if (!row) return false;
  const heartbeat = setInterval(() => {
    db.query(
      "UPDATE evaluation_runs SET heartbeat_at=now() WHERE id=$1 AND lease=$2",
      [row.id, lease],
    ).catch(() => {});
  }, 15000);
  try {
    const provider = getProvider(row.provider_id),
      existing = (
        await db.query(
          "SELECT variant_id FROM evaluation_outputs WHERE run_id=$1",
          [row.id],
        )
      ).rows;
    if (provider.version !== row.provider_version)
      throw new ProviderError(
        "PROVIDER_VERSION",
        "The queued provider version is not supported by this worker.",
        false,
      );
    for (const variant of ["A", "B"] as const) {
      if (existing.some((o) => o.variant_id === variant)) continue;
      const result = await executeSimulation(
        provider,
        buildProviderRequest(row.snapshot, row, variant),
      );
      const saved = await db.query(
        `INSERT INTO evaluation_outputs(run_id,variant_id,response,error,attempts,latency_ms) SELECT $1,$2,$3,$4,$5,$6 WHERE EXISTS(SELECT 1 FROM evaluation_runs WHERE id=$1 AND lease=$7 AND status='running') ON CONFLICT DO NOTHING`,
        [
          row.id,
          variant,
          result.response ? JSON.stringify(result.response) : null,
          result.error ? JSON.stringify(result.error) : null,
          result.attempts,
          result.latency_ms,
          lease,
        ],
      );
      if (!saved.rowCount) return true;
    }
    const run = await getEvaluation(row.id);
    if (!run) return true;
    const failures = run.outputs.filter((o) => o.error).length;
    if (run.outputs.length !== 2)
      throw new Error("Evaluation did not produce both variant results.");
    const status =
      failures === 2 ? "failed" : failures ? "partial" : "completed";
    const metrics = evaluateExperiment(row.snapshot, run.outputs);
    await db.query(
      "UPDATE evaluation_runs SET status=$1,metrics=$2,completed_at=now(),lease=NULL WHERE id=$3 AND lease=$4",
      [status, JSON.stringify(metrics), row.id, lease],
    );
  } catch (error) {
    // Unexpected infrastructure failures stay resumable; configuration failures terminate visibly.
    if (error instanceof ProviderError) {
      for (const variant of ["A", "B"] as const)
        await db.query(
          `INSERT INTO evaluation_outputs(run_id,variant_id,error,attempts,latency_ms) SELECT $1,$2,$3,1,0 WHERE EXISTS(SELECT 1 FROM evaluation_runs WHERE id=$1 AND lease=$4) ON CONFLICT DO NOTHING`,
          [
            row.id,
            variant,
            JSON.stringify({
              code: error.code,
              message: error.message,
              retryable: false,
            }),
            lease,
          ],
        );
      await db.query(
        "UPDATE evaluation_runs SET status='failed',completed_at=now(),lease=NULL WHERE id=$1 AND lease=$2",
        [row.id, lease],
      );
    } else {
      await db
        .query(
          "UPDATE evaluation_runs SET status='queued',lease=NULL WHERE id=$1 AND lease=$2",
          [row.id, lease],
        )
        .catch(() => {});
      throw error;
    }
  } finally {
    clearInterval(heartbeat);
  }
  return true;
}
