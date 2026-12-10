import { datasetPreview } from "@/lib/repository";
import { serverError, uuid } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!uuid.safeParse(id).success)
    return Response.json({ error: "Invalid dataset ID." }, { status: 400 });
  try {
    const data = await datasetPreview(id);
    return data
      ? Response.json(data)
      : Response.json({ error: "Dataset not found." }, { status: 404 });
  } catch (e) {
    return serverError(e);
  }
}
