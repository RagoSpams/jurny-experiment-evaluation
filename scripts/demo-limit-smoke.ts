import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import {
  DemoLimitError,
  enforceDemoCapacity,
  reserveDemoRequest,
} from "../src/lib/demo-limits";
// Run only against the LOCAL disposable development DB, never a live demo:
if (
  !new URL(process.env.DATABASE_URL || "").hostname.match(
    /^(127\.0\.0\.1|localhost)$/,
  )
)
  throw new Error("Quota fault injection is restricted to a local database.");
process.env.DEMO_MODE = "true";
const bucket = `write:${new Date().toISOString().slice(0, 10)}`;
const before = (
  await db.query("SELECT used FROM demo_usage WHERE bucket=$1", [bucket])
).rows[0];
try {
  await db.query(
    "INSERT INTO demo_usage(bucket,used) VALUES($1,99) ON CONFLICT(bucket) DO UPDATE SET used=99",
    [bucket],
  );
  const concurrent = await Promise.allSettled([
    reserveDemoRequest(true),
    reserveDemoRequest(true),
  ]);
  assert.equal(concurrent.filter((r) => r.status === "fulfilled").length, 1);
  const rejected = concurrent.find((r) => r.status === "rejected");
  assert.ok(
    rejected &&
      rejected.status === "rejected" &&
      rejected.reason instanceof DemoLimitError,
  );
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await assert.rejects(
      enforceDemoCapacity(client, "experiments", 201),
      DemoLimitError,
    );
  } finally {
    await client.query("ROLLBACK");
    client.release();
  }
  console.log(
    "PASS: concurrent global request budget admits exactly one final write; persisted capacity rejects excess records.",
  );
} finally {
  if (before)
    await db.query("UPDATE demo_usage SET used=$2 WHERE bucket=$1", [
      bucket,
      before.used,
    ]);
  else await db.query("DELETE FROM demo_usage WHERE bucket=$1", [bucket]);
  await db.end();
}
