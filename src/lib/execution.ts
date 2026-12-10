import { after } from "next/server";
import { processEvaluationJob } from "../evaluation/worker";
import { processCustomerJob } from "./worker";

export function scheduleRun(
  kind: "aggregate" | "customer",
  id: string,
  status = "queued",
) {
  if (
    (process.env.EXECUTION_MODE !== "serverless" && !process.env.VERCEL) ||
    !["queued", "running"].includes(status)
  )
    return;
  // after() is bounded, not a durable delivery queue. The durable PostgreSQL
  // row/arm outputs plus status polling recover interruptions after lease expiry.
  after(async () => {
    try {
      await (kind === "aggregate"
        ? processEvaluationJob(id)
        : processCustomerJob(id));
    } catch {
      console.error(
        "Simulation execution interrupted; the persisted job remains resumable.",
      );
    }
  });
}
