import { scheduleRun } from "@/lib/execution";
import { z } from "zod";
import { createRun, listRuns } from "@/lib/repository";
import { readBody, serverError, uuid } from "@/lib/http";
import { experimentSchema } from "@/lib/experiment";
export const maxDuration = 120;
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(await listRuns());
  } catch (e) {
    return serverError(e);
  }
}
export async function POST(request: Request) {
  let body;
  try {
    body = experimentSchema
      .extend({ dataset_id: uuid, name: z.string().trim().min(1).max(120) })
      .safeParse(await readBody(request));
  } catch {
    return Response.json({ error: "Invalid run request." }, { status: 400 });
  }
  if (!body.success)
    return Response.json(
      {
        error:
          "Provide a dataset, evaluation name, both scenarios and audience (at least 5 characters each), and 10–10,000 synthetic people per variant.",
      },
      { status: 400 },
    );
  try {
    const id = await createRun(body.data.dataset_id, body.data.name, body.data);
    if (id) scheduleRun("customer", id);
    return id
      ? Response.json({ id }, { status: 201 })
      : Response.json({ error: "Dataset not found." }, { status: 404 });
  } catch (e) {
    return serverError(e);
  }
}
