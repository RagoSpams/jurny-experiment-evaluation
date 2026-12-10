import { z } from "zod";
import { getEvaluation } from "@/evaluation/repository";
import { apiError } from "@/evaluation/api";
import { evaluateExperiment } from "@/evaluation/metrics";
import { csvCell } from "@/lib/csv";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  c: { params: Promise<{ id: string }> },
) {
  const { id } = await c.params;
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: "Invalid run ID." }, { status: 400 });
  try {
    const run = await getEvaluation(id);
    if (!run)
      return Response.json({ error: "Run not found." }, { status: 404 });
    const report = {
      application: "Jurny — Experiment Evaluation",
      independent_prototype: true,
      mock: run.provider_id === "stub",
      ...run,
      metrics: run.metrics || evaluateExperiment(run.snapshot, run.outputs),
    };
    if (new URL(request.url).searchParams.get("format") === "json")
      return new Response(JSON.stringify(report, null, 2), {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="jurny-report-${id}.json"`,
        },
      });
    const header = [
      "experiment",
      "experiment_version",
      "date",
      "variant",
      "human_participants",
      "human_conversions",
      "actual_conversion_rate",
      "predicted_conversion_rate",
      "actual_non_conversion_rate",
      "predicted_non_conversion_rate",
      "absolute_error_pp",
      "signed_error_pp",
      "configuration",
      "provider",
      "provider_version",
      "mock",
      "run_id",
      "seed",
      "methodology",
      "status",
    ];
    const rows = report.metrics.arms.map((a) =>
      [
        run.snapshot.name,
        run.snapshot.version,
        run.snapshot.occurred_on,
        a.variant,
        a.participants,
        a.conversions,
        a.actual,
        a.predicted,
        a.actual_non_conversion,
        a.predicted_non_conversion,
        a.absolute_error === null ? null : a.absolute_error * 100,
        a.signed_error === null ? null : a.signed_error * 100,
        run.configuration_id,
        run.provider_id,
        run.provider_version,
        report.mock,
        id,
        run.seed,
        report.metrics.methodology,
        run.status,
      ]
        .map(csvCell)
        .join(","),
    );
    return new Response([header.join(","), ...rows].join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="jurny-report-${id}.csv"`,
      },
    });
  } catch (e) {
    return apiError(e);
  }
}
