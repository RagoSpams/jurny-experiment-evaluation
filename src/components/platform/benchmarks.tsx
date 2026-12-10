"use client";
import { useState } from "react";
import Link from "next/link";
import { buildBenchmarks } from "@/evaluation/benchmarks";
import { percent, pp } from "@/lib/format";
import {
  configurations,
  DataState,
  DateFilters,
  MetricStrip,
  NoData,
  PageTitle,
  usePlatform,
  ConfigurationName,
} from "./shared";
import { TrendChart } from "./charts";
export function Benchmarks() {
  const { data, error, refresh } = usePlatform(),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [selected, setSelected] = useState(["reference-v1", "candidate-v2"]);
  const bench = data
    ? buildBenchmarks(data, { from, to, configurations: selected })
    : null;
  return (
    <>
      <PageTitle
        title="Benchmarks"
        description="Compare conversion prediction error across matched experiments and monitor performance over time."
      />
      <div className="benchmark-filters">
        <DateFilters {...{ from, to, setFrom, setTo }} />
        <fieldset className="configuration-picks">
          <legend>Simulation configurations</legend>
          {configurations
            .filter(
              (c) =>
                data?.runs.some((r) => r.configuration_id === c.id) ||
                ["reference-v1", "candidate-v2"].includes(c.id),
            )
            .map((c) => (
              <label className="checkbox-label" key={c.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(c.id)}
                  onChange={(e) =>
                    setSelected((prev) =>
                      e.target.checked
                        ? [...prev, c.id]
                        : prev.filter((id) => id !== c.id),
                    )
                  }
                />
                {c.label}
              </label>
            ))}
        </fieldset>
      </div>
      {!data || !bench ? (
        <DataState error={error} onRetry={() => void refresh()} />
      ) : !selected.length ? (
        <NoData title="Choose a configuration">
          <p>
            Select one or more configurations to inspect their benchmark
            coverage.
          </p>
        </NoData>
      ) : (
        <>
          <MetricStrip
            items={[
              {
                label: "Evaluated experiments",
                value: bench.overall.experiments,
                note: `${bench.overall.evaluations} latest experiment/configuration pairs`,
              },
              {
                label: "Mean absolute conversion error",
                value: pp(bench.overall.mean_absolute_error),
                note: "Macro-average · Not classification accuracy",
              },
              {
                label: "Mean signed error",
                value: pp(bench.overall.mean_signed_error, true),
                note: "Positive: overprediction · Negative: underprediction",
              },
              {
                label: "Winner agreement",
                value: percent(bench.overall.winner_agreement),
                note: "Observed winners; ties count as a distinct outcome",
              },
            ]}
          />
          <section className="workspace-panel">
            <div className="section-heading">
              <div>
                <h2>Configuration comparison</h2>
                <p>
                  {bench.common_experiments} shared experiments with matching
                  version and seed. Ranking uses this common set only.
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Configuration</th>
                    <th>All coverage</th>
                    <th>Common coverage</th>
                    <th>MAE on common set</th>
                    <th>Signed error</th>
                    <th>Lift error</th>
                    <th>Winner agreement</th>
                  </tr>
                </thead>
                <tbody>
                  {bench.groups.map((g) => (
                    <tr key={g.key}>
                      <td>
                        <ConfigurationName id={g.configuration_id} />
                        <small>{g.provider_version} · Mock fixture</small>
                      </td>
                      <td>{g.coverage}</td>
                      <td>{g.comparable.evaluations}</td>
                      <td>
                        <strong>{pp(g.comparable.mean_absolute_error)}</strong>
                      </td>
                      <td>{pp(g.comparable.mean_signed_error, true)}</td>
                      <td>{pp(g.comparable.mean_lift_error)}</td>
                      <td>{percent(g.comparable.winner_agreement)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!bench.common_experiments ? (
              <p className="platform-alert info">
                No comparable common coverage. Run the selected configurations
                on the same experiment versions and seeds to enable ranking.
              </p>
            ) : null}
          </section>
          <section className="workspace-panel">
            <div className="section-heading">
              <div>
                <h2>Conversion error over time</h2>
                <p>
                  By experiment date · Latest validated results · Percentage
                  points
                </p>
              </div>
            </div>
            <TrendChart trend={bench.trend} />
            {bench.recent && bench.previous ? (
              <div className="period-summary">
                <span>
                  Recent period{" "}
                  <strong>
                    {bench.recent.month}: {pp(bench.recent.mean_absolute_error)}
                  </strong>
                </span>
                <span>
                  Prior period{" "}
                  <strong>
                    {bench.previous.month}:{" "}
                    {pp(bench.previous.mean_absolute_error)}
                  </strong>
                </span>
                <p>
                  Recent signed bias: {pp(bench.recent.mean_signed_error, true)}
                  . Coverage and case mix can differ. Deteriorating prediction
                  error is a signal to investigate, not proof of drift or
                  overfitting.
                </p>
              </div>
            ) : null}
          </section>
          <section className="workspace-panel">
            <div className="section-heading">
              <h2>Per-experiment performance</h2>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Experiment / date</th>
                    <th>Configuration</th>
                    <th>Mean absolute error</th>
                    <th>Signed error</th>
                    <th>Lift error</th>
                    <th>Winner agreement</th>
                  </tr>
                </thead>
                <tbody>
                  {bench.entries.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link
                          href={`/experiments/${r.experiment_id}?run=${r.id}`}
                        >
                          {r.snapshot.name}
                        </Link>
                        <small>{r.date}</small>
                      </td>
                      <td>
                        <ConfigurationName id={r.configuration_id} />
                      </td>
                      <td>{pp(r.metrics!.mean_absolute_error)}</td>
                      <td>{pp(r.metrics!.mean_signed_error, true)}</td>
                      <td>{pp(r.metrics!.lift_error)}</td>
                      <td>
                        {r.metrics!.winner_agreement ? "Match" : "Mismatch"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <details className="metric-definitions">
            <summary>Metric definitions & aggregation methodology</summary>
            <p>{bench.methodology}</p>
            <p>
              MAE = (|predicted A − actual A| + |predicted B − actual B|) / 2.
              Signed error uses the same mean without absolute values. Lift
              error = |(predicted B − predicted A) − (actual B − actual A)|.
              Rates are decimals internally; errors are displayed in percentage
              points.
            </p>
            <p>
              Coverage counts one latest validated result per
              experiment/configuration. Missing ground truth, failed runs and
              pending runs do not contribute. {bench.excluded_prediction_only}{" "}
              prediction-only completed runs are excluded in this view. Human
              sample-size weighting is not used.
            </p>
          </details>
        </>
      )}
    </>
  );
}
