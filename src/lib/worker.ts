import { randomUUID } from "node:crypto";
import { db } from "./db";
import { adapterVersion, predictWithRetry } from "./blackbox";
import type { RunConfig, Variant } from "./types";
export async function processCustomerJob(runId?: string): Promise<boolean> {
  const lease = randomUUID();
  try {
    const claimed = await db.query(
      `UPDATE runs SET status='running',lease=$1,heartbeat_at=now()
        WHERE id=(SELECT id FROM runs WHERE ($2::uuid IS NULL OR id=$2) AND config->>'evaluationType'='population' AND (status='queued' OR (status='running' AND heartbeat_at < now()-interval '90 seconds'))
        ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING id,config`,
      [lease, runId || null],
    );
    const run = claimed.rows[0] as
      { id: string; config: RunConfig } | undefined;
    if (!run) return false;
    const heartbeat = setInterval(() => {
      db.query("UPDATE runs SET heartbeat_at=now() WHERE id=$1 AND lease=$2", [
        run.id,
        lease,
      ]).catch(() => {});
    }, 15000);
    try {
      const existing = (
        await db.query("SELECT variant FROM simulations WHERE run_id=$1", [
          run.id,
        ])
      ).rows;
      for (const variant of ["A", "B"] as Variant[]) {
        if (existing.some((row) => row.variant === variant)) continue;
        const result =
          run.config.adapterVersion === adapterVersion
            ? await predictWithRetry(
                {
                  request_id: `${run.id}:${variant}`,
                  variant,
                  scenario:
                    variant === "A"
                      ? run.config.scenario_a
                      : run.config.scenario_b,
                  audience: run.config.audience,
                  population_size: run.config.population_size,
                },
                run.config.mode,
              )
            : {
                population_size: null,
                converted_count: null,
                not_converted_count: null,
                error: "Worker does not support this adapter version.",
                attempts: 1,
                latency_ms: 0,
              };
        await db.query(
          `INSERT INTO simulations(run_id,variant,population_size,converted_count,not_converted_count,error,attempts,latency_ms)
            SELECT $1,$2,$3,$4,$5,$6,$7,$8 WHERE EXISTS(SELECT 1 FROM runs WHERE id=$1 AND lease=$9 AND status='running')
            ON CONFLICT(run_id,variant) DO NOTHING`,
          [
            run.id,
            variant,
            result.population_size,
            result.converted_count,
            result.not_converted_count,
            result.error,
            result.attempts,
            result.latency_ms,
            lease,
          ],
        );
      }
      await db.query(
        `UPDATE runs SET status=CASE
          WHEN NOT EXISTS(SELECT 1 FROM simulations WHERE run_id=$1 AND error IS NULL) THEN 'failed'
          WHEN EXISTS(SELECT 1 FROM simulations WHERE run_id=$1 AND error IS NOT NULL) THEN 'partial' ELSE 'completed' END,
          completed_at=now(),lease=NULL WHERE id=$1 AND lease=$2`,
        [run.id, lease],
      );
      console.log(`Finished population evaluation ${run.id}.`);
    } finally {
      clearInterval(heartbeat);
    }

    return true;
  } catch (error) {
    await db
      .query("UPDATE runs SET status='queued',lease=NULL WHERE lease=$1", [
        lease,
      ])
      .catch(() => {});
    throw error;
  }
}
