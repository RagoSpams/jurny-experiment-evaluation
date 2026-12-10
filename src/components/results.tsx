"use client";
import { Check, Info, TriangleAlert } from "lucide-react";
import type { Metrics, RunDetail } from "@/lib/types";
import { percent, pp } from "./ui";
import { ObservedTable } from "./observed-table";
import { OutcomeBreakdown } from "./outcome-breakdown";
import { ExperimentDetails } from "./experiment-details";

function ConversionChart({ metrics }: { metrics: Metrics }) {
  const max = Math.min(
    1,
    Math.max(
      0.2,
      ...metrics.variants.flatMap((v) => [
        v.actual,
        v.simulated || 0,
        v.interval[1],
      ]),
    ) * 1.15,
  );
  const top = 30,
    height = 175,
    bottom = top + height;
  const y = (n: number) => bottom - (n / max) * height;
  return (
    <section className="panel chart-panel">
      <div className="section-heading">
        <h3>Conversion by variant</h3>
        <div className="legend">
          <span>
            <i className="actual" />
            Actual
          </span>
          <span>
            <i className="simulated" />
            Simulated
          </span>
        </div>
      </div>
      <svg
        viewBox="0 0 540 255"
        role="img"
        aria-label={metrics.variants
          .map(
            (v) =>
              `Variant ${v.variant}: actual ${percent(v.actual)}, simulated ${percent(v.simulated)}`,
          )
          .join(". ")}
      >
        {Array.from({ length: 5 }, (_, i) => {
          const value = (max * i) / 4;
          return (
            <g key={i}>
              <line
                x1="54"
                x2="522"
                y1={y(value)}
                y2={y(value)}
                stroke="#e6e8ec"
              />
              <text
                x="43"
                y={y(value) + 4}
                textAnchor="end"
                className="axis-text"
              >
                {Math.round(value * 100)}%
              </text>
            </g>
          );
        })}
        {metrics.variants.map((v, i) => {
          const x = 125 + i * 230;
          return (
            <g key={v.variant}>
              <rect
                x={x - 27}
                y={y(v.actual)}
                width="57"
                height={Math.max(0, bottom - y(v.actual))}
                rx="2"
                fill="#18725a"
              />
              <line
                x1={x + 1}
                x2={x + 1}
                y1={y(v.interval[0])}
                y2={y(v.interval[1])}
                stroke="#114d3d"
                strokeWidth="1.5"
              />
              <line
                x1={x - 5}
                x2={x + 7}
                y1={y(v.interval[0])}
                y2={y(v.interval[0])}
                stroke="#114d3d"
              />
              <line
                x1={x - 5}
                x2={x + 7}
                y1={y(v.interval[1])}
                y2={y(v.interval[1])}
                stroke="#114d3d"
              />
              <text
                x={x}
                y={y(v.interval[1]) - 8}
                textAnchor="middle"
                className="bar-label"
              >
                {percent(v.actual)}
              </text>
              {v.simulated !== null ? (
                <>
                  <rect
                    x={x + 39}
                    y={y(v.simulated)}
                    width="57"
                    height={Math.max(0, bottom - y(v.simulated))}
                    rx="2"
                    fill="#c1b2ec"
                  />
                  <text
                    x={x + 68}
                    y={y(v.simulated) - 8}
                    textAnchor="middle"
                    className="bar-label"
                  >
                    {percent(v.simulated)}
                  </text>
                </>
              ) : (
                <text
                  x={x + 68}
                  y={bottom - 10}
                  textAnchor="middle"
                  className="axis-text"
                >
                  —
                </text>
              )}
              <text
                x={x + 34}
                y="234"
                textAnchor="middle"
                className="variant-label"
              >
                Variant {v.variant}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="chart-caption">
        Whiskers show 95% confidence intervals for observed rates.
      </p>
    </section>
  );
}
function ComparisonSummary({ data }: { data: RunDetail }) {
  const { metrics: m, run } = data;
  const direction =
    m.actualLift === 0
      ? "Neither variant has an observed lead"
      : m.agreement
        ? `Both favor variant ${m.actualLift > 0 ? "B" : "A"}`
        : "Simulation and customers favor different variants";
  const uncertain = m.liftInterval[0] <= 0 && m.liftInterval[1] >= 0;
  return (
    <section className="panel summary-panel">
      <h3>Comparison summary</h3>
      <div className="table-scroll">
        <table className="summary-table">
          <thead>
            <tr>
              <th>Variant</th>
              <th>Actual</th>
              <th>Simulated</th>
              <th>Error</th>
            </tr>
          </thead>
          <tbody>
            {m.variants.map((v) => (
              <tr key={v.variant}>
                <td>
                  <strong>{v.variant}</strong>
                  <small>{v.n.toLocaleString()} customers</small>
                </td>
                <td>
                  {percent(v.actual)}
                  <small>
                    {percent(v.interval[0])}–{percent(v.interval[1])}
                  </small>
                </td>
                <td>{percent(v.simulated)}</td>
                <td>{pp(v.error)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="caption">
        Actual lift B − A: <strong>{pp(m.actualLift, true)}</strong> · Simulated
        lift: <strong>{pp(m.simulatedLift, true)}</strong>
      </p>
      <p className="caption">
        Observed rates include 95% Wilson confidence intervals.
      </p>
      {m.agreement !== null ? (
        <>
          <div className={`insight ${m.agreement ? "positive" : "caution"}`}>
            {m.agreement ? <Check size={17} /> : <TriangleAlert size={17} />}
            <strong>{direction}</strong>
          </div>
          <p className="caption">
            Lift error: <strong>{pp(m.liftError)}</strong>.{" "}
            {uncertain
              ? "The observed lift interval includes zero; the winner is uncertain."
              : "The observed lift interval excludes zero."}
          </p>
          <p className="caption">
            Observed lift 95% interval: {pp(m.liftInterval[0], true)} to{" "}
            {pp(m.liftInterval[1], true)}.
          </p>
        </>
      ) : (
        <div className="insight neutral">
          <Info size={17} />
          <span>
            Both variant simulations must succeed to compare A/B lift.
          </span>
        </div>
      )}
      <p className="source-note">
        {run.config.mode === "stub"
          ? "Synthetic simulation · Deterministic API stub"
          : "Synthetic simulation · Black-box API"}
      </p>
    </section>
  );
}
export function Results({ data }: { data: RunDetail }) {
  const m = data.metrics;
  return (
    <>
      <div className="metric-strip">
        <div>
          <span>Actual converted</span>
          <strong>{percent(m.observed.rate)}</strong>
          <small>
            {m.observed.conversions.toLocaleString()} of{" "}
            {m.observed.n.toLocaleString()} customers
          </small>
        </div>
        <div>
          <span>Actual not converted</span>
          <strong>{percent(m.observed.nonConversionRate)}</strong>
          <small>
            {m.observed.nonConversions.toLocaleString()} of{" "}
            {m.observed.n.toLocaleString()} customers
          </small>
        </div>
        <div>
          <span>Synthetic people simulated</span>
          <strong>{m.simulatedPopulation.toLocaleString()}</strong>
          <small>Separate synthetic population</small>
        </div>
        <div>
          <span>Mean conversion-rate error</span>
          <strong>{pp(m.meanError)}</strong>
          <small>Average absolute A/B rate error</small>
        </div>
      </div>
      <div className="chart-grid">
        <ConversionChart metrics={m} />
        <ComparisonSummary data={data} />
      </div>
      <OutcomeBreakdown data={data} />
      <ExperimentDetails data={data} />
      <ObservedTable
        key={data.run.id}
        rows={data.customers}
        runId={data.run.id}
      />
    </>
  );
}
