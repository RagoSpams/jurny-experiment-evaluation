"use client";
import { useState } from "react";
import Link from "next/link";
import {
  CreationActions,
  DataState,
  MetricStrip,
  NoData,
  PageTitle,
  StateBadge,
  usePlatform,
} from "./shared";
import { ImportDialog } from "./import-dialog";
import { buildBenchmarks } from "@/evaluation/benchmarks";
import { percent, pp } from "@/lib/format";
import { TrendChart } from "./charts";
export function Overview() {
  const { data, error, refresh } = usePlatform(),
    [upload, setUpload] = useState(false);
  const bench = data
    ? buildBenchmarks(data, { configurations: ["reference-v1"] })
    : null;
  return (
    <>
      <PageTitle
        title="Overview"
        description="How closely do synthetic customer simulations predict actual conversion?"
        actions={<CreationActions onImport={() => setUpload(true)} />}
      />
      {!data || !bench ? (
        <DataState error={error} onRetry={() => void refresh()} />
      ) : (
        <>
          <MetricStrip
            items={[
              {
                label: "Total experiments",
                value: data.experiments.length,
                note: "Immutable human A/B test records",
              },
              {
                label: "Completed evaluations",
                value: data.runs.filter((r) => r.status === "completed").length,
                note: "Across all mock configurations",
              },
              {
                label: "Mean absolute conversion error",
                value: pp(bench.overall.mean_absolute_error),
                note: "Latest mock baseline · Macro-average",
              },
              {
                label: "Winner agreement",
                value: percent(bench.overall.winner_agreement),
                note: "Observed higher rate, including ties",
              },
            ]}
          />
          <div className="reviewer-banner">
            <div>
              <strong>A complete example, ready to inspect</strong>
              <p>
                Fictional experiments show accurate predictions, bias and a
                deterioration in November. All simulation outputs are mock
                fixtures.
              </p>
            </div>
            <Link
              className="button"
              href="/experiments/d7a0e001-1000-4000-8000-000000000001"
            >
              Open example report
            </Link>
            <a className="text-button" href="/api/examples?format=csv">
              Download sample CSV
            </a>
          </div>
          <section className="workspace-panel">
            <div className="section-heading">
              <div>
                <h2>Conversion prediction error over time</h2>
                <p>
                  Latest mock baseline evaluation per experiment · Lower error
                  is better
                </p>
              </div>
              <Link className="text-button" href="/benchmarks">
                Explore benchmarks
              </Link>
            </div>
            <TrendChart trend={bench.trend} />
            {bench.recent && bench.previous ? (
              <div className="period-summary">
                <span>
                  <strong>{bench.recent.month}</strong> ·{" "}
                  {pp(bench.recent.mean_absolute_error)} MAE
                </span>
                <span>
                  <strong>{bench.previous.month}</strong> ·{" "}
                  {pp(bench.previous.mean_absolute_error)} MAE
                </span>
                <p>
                  Different experiments contribute to each period. Higher error
                  alone does not establish drift or overfitting.
                </p>
              </div>
            ) : null}
          </section>
          <section className="workspace-panel">
            <div className="section-heading">
              <div>
                <h2>Actual vs predicted conversion</h2>
                <p>
                  Latest completed mock baseline · Separate rates for each arm
                </p>
              </div>
              <Link className="text-button" href="/experiments">
                All experiments
              </Link>
            </div>
            {bench.entries.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Experiment</th>
                      <th>Variant A · Actual / predicted</th>
                      <th>Variant B · Actual / predicted</th>
                      <th>Mean absolute error</th>
                      <th>Winner agreement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bench.entries.slice(0, 6).map((r) => (
                      <tr key={r.id}>
                        <td>
                          <Link
                            href={`/experiments/${r.experiment_id}?run=${r.id}`}
                          >
                            {r.snapshot.name}
                          </Link>
                          <small>{r.snapshot.occurred_on}</small>
                        </td>
                        <td>
                          <span className="actual-number">
                            {percent(r.metrics!.arms[0].actual)}
                          </span>
                          <span className="rate-divider">/</span>
                          <span className="predicted-number">
                            {percent(r.metrics!.arms[0].predicted)}
                          </span>
                        </td>
                        <td>
                          <span className="actual-number">
                            {percent(r.metrics!.arms[1].actual)}
                          </span>
                          <span className="rate-divider">/</span>
                          <span className="predicted-number">
                            {percent(r.metrics!.arms[1].predicted)}
                          </span>
                        </td>
                        <td>
                          <strong>{pp(r.metrics!.mean_absolute_error)}</strong>
                        </td>
                        <td>
                          {r.metrics!.winner_agreement ? "Match" : "Mismatch"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <NoData title="No validated evaluations yet">
                <p>
                  Create an experiment with human results and run the simulation
                  to populate this comparison.
                </p>
              </NoData>
            )}
          </section>
          <section className="recent-section">
            <div className="section-heading">
              <h2>Recent experiments</h2>
              <Link className="text-button" href="/experiments">
                View history
              </Link>
            </div>
            <div className="recent-experiments">
              {data.experiments.slice(0, 4).map((e) => (
                <Link href={`/experiments/${e.id}`} key={e.id}>
                  <div>
                    <strong>{e.name}</strong>
                    <small>
                      {e.occurred_on} ·{" "}
                      {e.source === "demo"
                        ? "Fictional example"
                        : "Client experiment"}
                    </small>
                  </div>
                  <StateBadge
                    run={data.runs.find((r) => r.experiment_id === e.id)}
                  />
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
      {upload ? (
        <ImportDialog
          onClose={() => setUpload(false)}
          onSaved={() => void refresh()}
        />
      ) : null}
    </>
  );
}
