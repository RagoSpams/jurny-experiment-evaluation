import { db } from "../src/lib/db";
import { z } from "zod";
const ids = process.argv.slice(2).map((id) => z.uuid().parse(id));
if (!ids.length)
  throw new Error(
    "Pass explicit test-created experiment UUIDs; this script never discovers records to delete.",
  );
const client = await db.connect();
try {
  await client.query("BEGIN");
  const rows = (
    await client.query(
      "SELECT id,name,source FROM experiments WHERE id=ANY($1::uuid[]) FOR UPDATE",
      [ids],
    )
  ).rows;
  if (
    rows.some(
      (r) =>
        r.source === "demo" ||
        !/^(Aggregate integration |Prediction-only integration |Browser (manual|JSON|CSV) |Prediction only )/.test(
          r.name,
        ),
    )
  )
    throw new Error(
      "Refusing to delete an experiment outside the explicit automated-test fixture namespace.",
    );
  await client.query(
    "DELETE FROM evaluation_outputs WHERE run_id IN (SELECT id FROM evaluation_runs WHERE experiment_id=ANY($1::uuid[]))",
    [ids],
  );
  await client.query(
    "DELETE FROM evaluation_runs WHERE experiment_id=ANY($1::uuid[])",
    [ids],
  );
  await client.query("DELETE FROM experiments WHERE id=ANY($1::uuid[])", [ids]);
  await client.query("COMMIT");
  console.log(
    `Removed ${rows.length} explicitly identified automated-test fixtures. Demo and client experiments preserved.`,
  );
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await db.end();
}
