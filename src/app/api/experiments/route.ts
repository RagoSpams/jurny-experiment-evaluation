import { readBody } from "@/lib/http";
import { listExperiments, saveExperiments } from "@/evaluation/repository";
import { parseExperiment } from "@/evaluation/schema";
import { apiError, guardMutation } from "@/evaluation/api";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(await listExperiments());
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(request: Request) {
  let input;
  try {
    guardMutation(request);
    input = parseExperiment(await readBody(request));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
  try {
    return Response.json(
      { experiment: (await saveExperiments([input], "manual"))[0] },
      { status: 201 },
    );
  } catch (e) {
    return apiError(e);
  }
}
