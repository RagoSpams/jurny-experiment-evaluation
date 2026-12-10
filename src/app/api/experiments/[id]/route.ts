import { scheduleRun } from "@/lib/execution";
import { z } from "zod";
import {
  findExperiment,
  experimentDetailData,
  queueEvaluation,
} from "@/evaluation/repository";
import { apiError, guardMutation } from "@/evaluation/api";
import { readBody } from "@/lib/http";
import { runInputSchema } from "@/evaluation/schema";
export const maxDuration = 120;
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: "Invalid experiment ID." }, { status: 400 });
  try {
    const data = await experimentDetailData(id);
    // One bounded job per request, even when an experiment has a large history.
    const pending = data?.runs.find((run) =>
      ["queued", "running"].includes(run.status),
    );
    if (pending) scheduleRun("aggregate", pending.id, pending.status);
    return data
      ? Response.json(data)
      : Response.json({ error: "Experiment not found." }, { status: 404 });
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: "Invalid experiment ID." }, { status: 400 });
  let body;
  try {
    guardMutation(request);
    body = runInputSchema.parse(await readBody(request));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
  try {
    if (!(await findExperiment(id)))
      return Response.json({ error: "Experiment not found." }, { status: 404 });
    const runId = await queueEvaluation(
      id,
      body.configuration_id,
      body.seed,
      body.request_key,
    );
    if (runId) scheduleRun("aggregate", runId);
    return Response.json({ id: runId }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
