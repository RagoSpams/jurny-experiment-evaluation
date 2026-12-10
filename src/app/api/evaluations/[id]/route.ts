import { scheduleRun } from "@/lib/execution";
import { z } from "zod";
import { getEvaluation } from "@/evaluation/repository";
import { apiError } from "@/evaluation/api";
export const maxDuration = 120;
export const dynamic = "force-dynamic";
export async function GET(_r: Request, c: { params: Promise<{ id: string }> }) {
  const { id } = await c.params;
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: "Invalid run ID." }, { status: 400 });
  try {
    const run = await getEvaluation(id);
    if (run) scheduleRun("aggregate", run.id, run.status);
    return run
      ? Response.json(run)
      : Response.json({ error: "Run not found." }, { status: 404 });
  } catch (e) {
    return apiError(e);
  }
}
