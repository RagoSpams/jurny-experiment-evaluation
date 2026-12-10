import { scheduleRun } from "@/lib/execution";
import { z } from "zod";
import { parseCustomers, sampleCsv } from "@/lib/csv";
import { listDatasets, saveDataset } from "@/lib/repository";
import { readBody, serverError } from "@/lib/http";
import { prepareDemo } from "@/lib/demo";
export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";
const uploadSchema = z.object({
  name: z.string().trim().min(1).max(120),
  csv: z.string(),
});
export async function GET() {
  try {
    return Response.json(await listDatasets());
  } catch (e) {
    return serverError(e);
  }
}
export async function POST(request: Request) {
  let name: string, csv: string, source: "sample" | "upload";
  try {
    const body = await readBody(request);
    if (z.object({ sample: z.literal(true) }).safeParse(body).success) {
      try {
        const result = await prepareDemo();
        scheduleRun("customer", result.id);
        return Response.json(
          { ...result, preview: parseCustomers(sampleCsv()).slice(0, 8) },
          { status: 201 },
        );
      } catch (error) {
        return serverError(error);
      }
    } else {
      const parsed = uploadSchema.safeParse(body);
      if (!parsed.success)
        throw new Error(
          "Provide a dataset name (1–120 characters) and CSV contents.",
        );
      ({ name, csv } = parsed.data);
      source = "upload";
    }
    const rows = parseCustomers(csv);
    if (new URL(request.url).searchParams.get("preview") === "true")
      return Response.json({
        preview: rows.slice(0, 8),
        row_count: rows.length,
        counts: {
          A: rows.filter((r) => r.variant === "A").length,
          B: rows.filter((r) => r.variant === "B").length,
        },
      });
    try {
      return Response.json(
        {
          dataset: await saveDataset(name, rows, source),
          preview: rows.slice(0, 8),
        },
        { status: 201 },
      );
    } catch (e) {
      return serverError(e);
    }
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Invalid CSV." },
      { status: 400 },
    );
  }
}
