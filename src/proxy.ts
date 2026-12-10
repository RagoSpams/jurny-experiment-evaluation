import { NextResponse, type NextRequest } from "next/server";
import {
  hostedDemo,
  reserveDemoRequest,
  DemoLimitError,
} from "./lib/demo-limits";

export async function proxy(request: NextRequest) {
  const mutation = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  if (mutation) {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host") || request.nextUrl.host;
    try {
      if (
        request.headers.get("sec-fetch-site") === "cross-site" ||
        (origin && new URL(origin).host !== host)
      )
        return Response.json(
          { error: "Cross-origin writes are not allowed." },
          { status: 403 },
        );
    } catch {
      return Response.json(
        { error: "Invalid request origin." },
        { status: 403 },
      );
    }
  }
  if (hostedDemo()) {
    if (
      process.env.SIMULATION_PROVIDER !== "stub" ||
      process.env.BLACKBOX_MODE !== "stub"
    )
      return Response.json(
        {
          error:
            "Hosted demo is disabled until both providers are explicitly configured as stub.",
        },
        { status: 503 },
      );
    if (request.nextUrl.pathname.startsWith("/api/")) {
      if (Number(request.headers.get("content-length") || 0) > 3 * 1024 * 1024)
        return Response.json(
          {
            error:
              "Hosted demo requests are limited to 3 MB. Use a small fictional dataset.",
          },
          { status: 413 },
        );
      try {
        await reserveDemoRequest(mutation);
      } catch (error) {
        return Response.json(
          {
            error:
              error instanceof DemoLimitError
                ? error.message
                : "The demo database is unavailable. Please try again shortly.",
          },
          {
            status: error instanceof DemoLimitError ? 429 : 503,
            headers: { "Retry-After": "60" },
          },
        );
      }
    }
  }
  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  if (request.nextUrl.pathname.startsWith("/api/"))
    response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|brand/|icon.png).*)"],
};
