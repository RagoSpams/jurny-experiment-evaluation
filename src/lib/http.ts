import { z } from "zod";
import { DemoLimitError, hostedDemo } from "./demo-limits";
export const uuid = z.uuid();
export async function readBody(request: Request) {
  const declared = Number(request.headers.get("content-length") || 0);
  const limit = (hostedDemo() ? 3 : 6) * 1024 * 1024;
  if (declared > limit) throw new Error("Upload exceeds the 5 MB CSV limit.");
  if (!request.body) throw new Error("Request body is required.");
  const reader = request.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error("Upload exceeds the 5 MB CSV limit.");
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new Error("Request must contain valid JSON.");
  }
}
export function serverError(error: unknown) {
  if (error instanceof DemoLimitError)
    return Response.json({ error: error.message }, { status: 429 });
  console.error(
    "Jurny request failed:",
    error instanceof Error ? error.name : "Unknown error",
  );
  return Response.json(
    {
      error:
        "The request could not be completed. Check that the database is running and try again.",
    },
    { status: 500 },
  );
}
