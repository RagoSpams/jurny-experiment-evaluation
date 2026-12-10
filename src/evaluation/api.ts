import { ZodError } from "zod";
import { ConflictError } from "./repository";
import { DemoLimitError } from "../lib/demo-limits";
export function apiError(error: unknown) {
  if (error instanceof DemoLimitError)
    return Response.json({ error: error.message }, { status: 429 });
  if (error instanceof ConflictError)
    return Response.json(
      { error: error.message, existing_id: error.existingId },
      { status: 409 },
    );
  if (error instanceof ZodError)
    return Response.json(
      {
        error: error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      },
      { status: 400 },
    );
  console.error(
    "Evaluation API error:",
    error instanceof Error ? error.name : "Unknown",
  );
  return Response.json(
    {
      error:
        "The request could not be completed. Check the database and retry.",
    },
    { status: 500 },
  );
}
export function guardMutation(request: Request) {
  const origin = request.headers.get("origin");
  // Next's internal URL can use localhost/0.0.0.0 behind its listener or a
  // reverse proxy. The Host authority is the browser-facing request target.
  const host = request.headers.get("host") || new URL(request.url).host;
  if (origin) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error("Cross-origin writes are not allowed.");
    }
    if (
      !["http:", "https:"].includes(parsed.protocol) ||
      parsed.host !== host ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new Error("Cross-origin writes are not allowed.");
  }
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new Error("Send application/json.");
}
