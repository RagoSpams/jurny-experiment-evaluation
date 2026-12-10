import { processEvaluationJob } from "../src/evaluation/worker";
import { processCustomerJob } from "../src/lib/worker";
import { db } from "../src/lib/db";
let stopping = false;
process.on("SIGINT", () => {
  stopping = true;
});
process.on("SIGTERM", () => {
  stopping = true;
});
console.log("Jurny worker listening for simulations.");
try {
  while (!stopping) {
    try {
      if (await processEvaluationJob()) continue;
      if (await processCustomerJob()) continue;
      await new Promise((resolve) => setTimeout(resolve, 750));
    } catch {
      console.error(
        "Worker infrastructure error; persisted work remains resumable.",
      );
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
} finally {
  await db.end();
}
