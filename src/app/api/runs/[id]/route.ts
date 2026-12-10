import { scheduleRun } from "@/lib/execution";
import { runDetail } from "@/lib/repository";
import { serverError, uuid } from "@/lib/http";
export const maxDuration = 120;
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!uuid.safeParse(id).success)
    return Response.json({ error: "Invalid evaluation ID." }, { status: 400 });
  try {
    const data = await runDetail(id);
    if (data) scheduleRun("customer", data.run.id, data.run.status);
    return data
      ? Response.json(data)
      : Response.json({ error: "Evaluation not found." }, { status: 404 });
  } catch (e) {
    return serverError(e);
  }
}
