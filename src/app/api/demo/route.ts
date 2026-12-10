import { scheduleRun } from "@/lib/execution";
import { prepareDemo } from "@/lib/demo";
import { sampleCsv } from "@/lib/csv";
import { serverError } from "@/lib/http";
export const maxDuration = 120;
export const dynamic = "force-dynamic";
export async function GET() {
  return new Response(sampleCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jurny-demo-customers.csv"',
    },
  });
}
export async function POST() {
  try {
    const result = await prepareDemo();
    scheduleRun("customer", result.id);
    return Response.json(result);
  } catch (error) {
    return serverError(error);
  }
}
