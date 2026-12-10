import { z } from "zod";
import { readBody } from "@/lib/http";
import { parseExperimentFile } from "@/evaluation/schema";
import { saveExperiments } from "@/evaluation/repository";
import { apiError, guardMutation } from "@/evaluation/api";
export async function POST(request: Request) {
  let records;
  try {
    guardMutation(request);
    const body = z
      .object({ format: z.enum(["csv", "json"]), contents: z.string() })
      .strict()
      .parse(await readBody(request));
    records = parseExperimentFile(body.contents, body.format);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
  if (new URL(request.url).searchParams.get("preview") === "true")
    return Response.json({ records });
  try {
    return Response.json(
      { experiments: await saveExperiments(records, "upload") },
      { status: 201 },
    );
  } catch (e) {
    return apiError(e);
  }
}
