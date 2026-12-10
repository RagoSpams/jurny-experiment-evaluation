import { runDetail } from "@/lib/repository";
import { csvCell } from "@/lib/csv";
import { serverError, uuid } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!uuid.safeParse(id).success)
    return Response.json({ error: "Invalid evaluation ID." }, { status: 400 });
  try {
    const data = await runDetail(id);
    if (!data)
      return Response.json({ error: "Evaluation not found." }, { status: 404 });
    const customers =
      new URL(request.url).searchParams.get("kind") === "customers";
    const header = customers
      ? [
          "customer_id",
          "variant",
          "question",
          "customer_response",
          "input",
          "converted",
          "run_id",
        ]
      : [
          "variant",
          "population",
          "population_size",
          "converted_count",
          "not_converted_count",
          "conversion_rate",
          "not_converted_rate",
          "absolute_rate_error_pp",
          "simulation_error",
          "attempts",
          "run_id",
          "adapter_mode",
          "adapter_version",
          "scenario",
          "audience",
        ];
    const rows: unknown[][] = customers
      ? data.customers.map((r) => [
          r.customer_id,
          r.variant,
          r.question,
          r.customer_response,
          r.input,
          r.converted,
          id,
        ])
      : data.metrics.variants.flatMap((v) => {
          const s = data.simulations.find((s) => s.variant === v.variant);
          const common = [
            id,
            data.run.config.mode,
            data.run.config.adapterVersion,
            v.variant === "A"
              ? data.run.config.scenario_a
              : data.run.config.scenario_b,
            data.run.config.audience,
          ];
          return [
            [
              v.variant,
              "observed",
              v.n,
              v.conversions,
              v.nonConversions,
              v.actual,
              v.actualNotConverted,
              null,
              null,
              null,
              ...common,
            ],
            [
              v.variant,
              "synthetic",
              v.simulationN,
              v.simulatedConversions,
              v.simulatedNonConversions,
              v.simulated,
              v.simulatedNotConverted,
              v.error === null ? null : v.error * 100,
              s?.error,
              s?.attempts,
              ...common,
            ],
          ];
        });
    const csv = [
      header.join(","),
      ...rows.map((row) => row.map(csvCell).join(",")),
    ].join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="jurny-${customers ? "responses" : "comparison"}-${id}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return serverError(e);
  }
}
