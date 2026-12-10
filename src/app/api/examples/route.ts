import { demoInputs } from "@/evaluation/fixtures";
import { csvCell } from "@/lib/csv";
export async function GET(request: Request) {
  const url = new URL(request.url),
    format = url.searchParams.get("format") || "csv",
    template = url.searchParams.get("template") === "true";
  const records = template ? demoInputs().slice(0, 1) : demoInputs();
  if (format === "json")
    return new Response(JSON.stringify(records, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="jurny-${template ? "template" : "experiments"}.json"`,
      },
    });
  const header = [
    "name",
    "description",
    "product_context",
    "audience",
    "conversion_objective",
    "variant_a_description",
    "participants_a",
    "conversions_a",
    "variant_b_description",
    "participants_b",
    "conversions_b",
    "start_date",
    "end_date",
    "fixture_key",
  ];
  return new Response(
    [
      header.join(","),
      ...records.map((e) =>
        [
          e.name,
          e.description,
          e.product_context,
          e.audience,
          e.conversion_objective,
          e.variant_a.description,
          e.variant_a.actual?.participants,
          e.variant_a.actual?.conversions,
          e.variant_b.description,
          e.variant_b.actual?.participants,
          e.variant_b.actual?.conversions,
          e.start_date,
          e.end_date,
          e.fixture_key,
        ]
          .map(csvCell)
          .join(","),
      ),
    ].join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="jurny-${template ? "template" : "experiments"}.csv"`,
      },
    },
  );
}
