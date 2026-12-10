import { scheduleRun } from "@/lib/execution";
export const maxDuration = 120;
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { getEvaluation, queueEvaluation } from "@/evaluation/repository";
import { apiError, guardMutation } from "@/evaluation/api";
export async function POST(
  request: Request,
  c: { params: Promise<{ id: string }> },
) {
  const { id } = await c.params;
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: "Invalid run ID." }, { status: 400 });
  try {
    guardMutation(request);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
  try {
    const parent = await getEvaluation(id);
    if (!parent)
      return Response.json({ error: "Run not found." }, { status: 404 });
    if (!["failed", "partial"].includes(parent.status))
      return Response.json(
        {
          error:
            "Only failed or partial runs can be retried. Start a new evaluation to compare completed results.",
        },
        { status: 409 },
      );
    const next = await queueEvaluation(
      parent.experiment_id,
      parent.configuration_id,
      parent.seed,
      randomUUID(),
      { retryOf: id, providerId: parent.provider_id },
    );
    if (next) scheduleRun("aggregate", next);
    return Response.json({ id: next }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
