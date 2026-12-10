import { Download } from "lucide-react";
import type { RunDetail } from "@/lib/types";
import { percent } from "./ui";
export function OutcomeBreakdown({ data }: { data: RunDetail }) {
  return (
    <section className="outcome-section">
      <div className="section-heading">
        <div>
          <h2>Converted vs not converted</h2>
          <p className="caption">
            Compare rates within each variant. Real and synthetic population
            sizes are shown separately.
          </p>
        </div>
        <a className="button" href={`/api/runs/${data.run.id}/export`}>
          <Download size={16} />
          Export comparison
        </a>
      </div>
      <div className="table-scroll bordered">
        <table className="outcome-table">
          <thead>
            <tr>
              <th>Variant</th>
              <th>Population</th>
              <th>People</th>
              <th>Converted</th>
              <th>Conversion rate</th>
              <th>Not converted</th>
              <th>Non-conversion rate</th>
            </tr>
          </thead>
          <tbody>
            {data.metrics.variants.flatMap((v) => [
              <tr key={`${v.variant}-real`}>
                <td>
                  <strong>{v.variant}</strong>
                </td>
                <td>
                  <span className="series-dot actual" />
                  Actual customers
                </td>
                <td>{v.n.toLocaleString()}</td>
                <td>{v.conversions.toLocaleString()}</td>
                <td className="rate-cell">{percent(v.actual)}</td>
                <td>{v.nonConversions.toLocaleString()}</td>
                <td>{percent(v.actualNotConverted)}</td>
              </tr>,
              <tr key={`${v.variant}-synthetic`}>
                <td>
                  <strong>{v.variant}</strong>
                </td>
                <td>
                  <span className="series-dot simulated" />
                  Synthetic population
                </td>
                <td>{v.simulationN?.toLocaleString() ?? "—"}</td>
                <td>{v.simulatedConversions?.toLocaleString() ?? "—"}</td>
                <td className="rate-cell">{percent(v.simulated)}</td>
                <td>{v.simulatedNonConversions?.toLocaleString() ?? "—"}</td>
                <td>{percent(v.simulatedNotConverted)}</td>
              </tr>,
            ])}
          </tbody>
        </table>
      </div>
      <p className="caption outcome-note">
        Conversion means the client-defined event (for example, purchase)
        recorded as 1 in the CSV. A recorded 0 means the customer did not
        convert within the same observation window.
      </p>
    </section>
  );
}
