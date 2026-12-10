import { prepareExperimentSuite } from "../src/evaluation/demo";
import { prepareDemo } from "../src/lib/demo";
import { db } from "../src/lib/db";
try {
  console.log("Jurny customer demo prepared:", await prepareDemo());
  console.log(
    "Jurny aggregate experiment suite:",
    await prepareExperimentSuite(),
  );
} finally {
  await db.end();
}
