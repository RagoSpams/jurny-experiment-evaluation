import { db } from "./db";

export function hostedDemo() {
  return process.env.DEMO_MODE === "true" || process.env.VERCEL === "1";
}
export class DemoLimitError extends Error {}

// Shared PostgreSQL counters survive cold starts and cannot be bypassed by
// changing IPs or sending concurrent requests. No visitor identifiers are stored.
export async function reserveDemoRequest(mutation: boolean) {
  if (!hostedDemo()) return;
  const result = await db.query(
    `INSERT INTO demo_usage(bucket,used) VALUES($1,1)
     ON CONFLICT(bucket) DO UPDATE SET used=demo_usage.used+1
     WHERE demo_usage.used < $2 RETURNING used`,
    [
      `${mutation ? "write" : "read"}:${new Date().toISOString().slice(0, mutation ? 10 : 13)}`,
      mutation ? 100 : 3000,
    ],
  );
  if (!result.rowCount)
    throw new DemoLimitError(
      "The shared demo request limit has been reached. Try again after the next UTC day (writes) or hour (reads).",
    );
}

export async function enforceDemoCapacity(
  client: { query: typeof db.query },
  kind: "experiments" | "datasets" | "runs" | "evaluation_runs",
  additional: number,
) {
  if (!hostedDemo()) return;
  const limits = {
    experiments: 200,
    datasets: 30,
    runs: 300,
    evaluation_runs: 500,
  };
  // All callers hold a transaction; this lock serializes count-plus-insert.
  await client.query("SELECT pg_advisory_xact_lock(7842902)");
  const result = await client.query(`SELECT count(*)::int AS n FROM ${kind}`);
  if (result.rows[0].n + additional > limits[kind])
    throw new DemoLimitError(
      `The shared fictional demo has reached its ${kind.replaceAll("_", " ")} capacity. Existing reports remain available.`,
    );
}
