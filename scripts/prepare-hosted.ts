import { prepareExperimentSuite } from "../src/evaluation/demo";
import { prepareDemo } from "../src/lib/demo";
import { processEvaluationJob } from "../src/evaluation/worker";
import { processCustomerJob } from "../src/lib/worker";
import { db } from "../src/lib/db";

// Run after migrations against a NEW dedicated demo database. Never copy a
// developer database to a public deployment. No raw data or credentials logged.
try {
  if (
    process.env.SIMULATION_PROVIDER !== "stub" ||
    process.env.BLACKBOX_MODE !== "stub"
  )
    throw new Error(
      "Set both providers to stub before preparing the fictional hosted demo.",
    );
  console.log("Preparing fictional examples.");
  await prepareDemo();
  await prepareExperimentSuite();
  let drained = false;
  for (let i = 0; i < 50; i++) {
    if (await processEvaluationJob()) continue;
    if (await processCustomerJob()) continue;
    drained = true;
    break;
  }
  if (!drained) throw new Error("Demo preparation exceeded its 50-job budget.");
  console.log("Fictional demonstration evaluations are ready.");
} finally {
  await db.end();
}
