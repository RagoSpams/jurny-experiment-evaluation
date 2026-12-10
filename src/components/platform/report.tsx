"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, LoaderCircle, Play, RotateCcw } from "lucide-react";
import type { EvaluationRun, ExperimentRecord } from "@/evaluation/domain";
import { evaluateExperiment } from "@/evaluation/metrics";
import { percent, pp } from "@/lib/format";
import { api } from "../web-api";
import {
  configurations,
  ConfigurationName,
  DataState,
  MetricStrip,
  PageTitle,
  StateBadge,
} from "./shared";
import { RateChart } from "./charts";

const relative = (n: number | null) =>
  n === null ? "Undefined" : `${(n * 100).toFixed(2)}%`;
const winnerName = (n: string | null) =>
  !n ? "Not available" : n === "tie" ? "Tie" : `Variant ${n}`;
export function ExperimentReport({ id }: { id: string }) {
  const router = useRouter(),
    params = useSearchParams();
  const [data, setData] = useState<{
    experiment: ExperimentRecord;
    runs: EvaluationRun[];
  } | null>(null);
  const [selected, setSelected] = useState(params.get("run") || ""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [configuration, setConfiguration] = useState("reference-v1"),
    [seed, setSeed] = useState(42);
  const requestKey = useRef<string | null>(null);
  const refresh = useCallback(
    async (selectId?: string) => {
      const result = await api<{
        experiment: ExperimentRecord;
        runs: EvaluationRun[];
      }>(`/api/experiments/${id}`);
      setData(result);
      setError("");
      if (selectId) setSelected(selectId);
      else
        setSelected((current) =>
          result.runs.some((r) => r.id === current)
            ? current
            : result.runs[0]?.id || "",
        );
      return result;
    },
    [id],
  );
  useEffect(() => {
    const controller = new AbortController();
    api<{ experiment: ExperimentRecord; runs: EvaluationRun[] }>(
      `/api/experiments/${id}`,
      { signal: controller.signal },
    )
      .then((result) => {
        setData(result);
        setSelected((current) =>
          result.runs.some((r) => r.id === current)
            ? current
            : result.runs[0]?.id || "",
        );
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [id]);
  const active = data?.runs.some(
    (r) => r.status === "queued" || r.status === "running",
  );
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => {
      void refresh().catch((e) => setError(e.message));
    }, 750);
    return () => clearInterval(timer);
  }, [active, refresh]);
  async function start() {
    setBusy(true);
    setError("");
    requestKey.current ||= crypto.randomUUID();
    try {
      const run = await api<{ id: string }>(`/api/experiments/${id}`, {
        method: "POST",
        body: JSON.stringify({
          configuration_id: configuration,
          seed,
          request_key: requestKey.current,
        }),
      });
      await refresh(run.id);
      requestKey.current = null;
      router.replace(`/experiments/${id}?run=${run.id}`, { scroll: false });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function retry(runId: string) {
    setBusy(true);
    setError("");
    try {
      const next = await api<{ id: string }>(
        `/api/evaluations/${runId}/retry`,
        { method: "POST", body: "{}" },
      );
      await refresh(next.id);
      router.replace(`/experiments/${id}?run=${next.id}`, { scroll: false });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <DataState
        error={error}
        onRetry={() => void refresh().catch((e) => setError(e.message))}
      />
    );
  const { experiment, runs } = data,
    run = runs.find((r) => r.id === selected);
  const metrics = run
    ? run.metrics || evaluateExperiment(run.snapshot, run.outputs)
    : null;
  const pending = run && ["queued", "running"].includes(run.status);
  const byConfiguration = [
    ...new Map(
      runs
        .filter((r) => r.status === "completed")
        .map(
          (r) =>
            [
              `${r.configuration_id}|${r.seed}|${r.provider_version}`,
              r,
            ] as const,
        )
        .reverse(),
    ).values(),
  ];
  const controls = (
    <>
      <section className="simulation-toolbar" aria-label="Simulation controls">
        <div>
          <h2>Run a simulation</h2>
          <p>
            The provider receives variant and audience context; human outcomes
            stay private.
          </p>
        </div>
        <label>
          Configuration
          <select
            aria-label="Simulation configuration"
            value={configuration}
            onChange={(e) => {
              setConfiguration(e.target.value);
              requestKey.current = null;
            }}
          >
            {configurations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Seed
          <input
            aria-label="Simulation seed"
            type="number"
            min={0}
            max={2147483647}
            step={1}
            value={seed}
            onChange={(e) => {
              setSeed(e.target.valueAsNumber);
              requestKey.current = null;
            }}
          />
        </label>
        <button
          className="button primary"
          disabled={
            busy || !Number.isInteger(seed) || seed < 0 || seed > 2147483647
          }
          onClick={() => void start()}
        >
          {busy ? (
            <LoaderCircle size={15} className="spin" />
          ) : (
            <Play size={15} />
          )}
          {busy ? "Starting…" : "Run evaluation"}
        </button>
      </section>
      {runs.length ? (
        <div className="run-selection">
          <label>
            Evaluation history
            <select
              aria-label="Evaluation history"
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                router.replace(`/experiments/${id}?run=${e.target.value}`, {
                  scroll: false,
                });
              }}
            >
              {runs.map((r) => (
                <option value={r.id} key={r.id}>
                  {configurations.find((c) => c.id === r.configuration_id)
                    ?.label || r.configuration_id}{" "}
                  · {r.status} · {new Date(r.created_at).toLocaleString()}
                </option>
              ))}
            </select>
          </label>
          {run ? <StateBadge run={run} /> : null}
        </div>
      ) : (
        <div className="platform-empty">
          <h2>Ready for its first evaluation</h2>
          <p>
            Choose a mock configuration and run the aggregate simulation. Actual
            conversion rates have already been calculated from your saved
            counts.
          </p>
        </div>
      )}
    </>
  );
  return (
    <>
      <PageTitle
        title={experiment.name}
        description={experiment.conversion_objective}
        actions={
          run ? (
            <>
              <a className="button" href={`/api/evaluations/${run.id}/export`}>
                <Download size={15} />
                Export CSV
              </a>
              <a
                className="button"
                href={`/api/evaluations/${run.id}/export?format=json`}
              >
                JSON report
              </a>
              <button className="button" onClick={() => window.print()}>
                Print report
              </button>
            </>
          ) : undefined
        }
      />
      <div className="report-context">
        <div className="context-meta">
          <span>{experiment.occurred_on}</span>
          <span>Version {experiment.version}</span>
          <span>
            {experiment.source === "demo"
              ? "Fictional example"
              : experiment.source === "manual"
                ? "Manually entered experiment"
                : "Imported experiment"}
          </span>
        </div>
      </div>
      {error ? (
        <p className="platform-alert error" role="alert">
          {error}
        </p>
      ) : null}
      {params.get("notice") === "queue-failed" ? (
        <p className="platform-alert info">
          The experiment was saved successfully. Start its simulation below.
        </p>
      ) : null}
      {!run || pending ? controls : null}
      {run && metrics ? (
        <>
          <p
            className={`provenance-banner ${run.provider_id === "stub" ? "mock" : ""}`}
          >
            <strong>
              {run.provider_id === "stub"
                ? "Mock simulation output"
                : "External simulation output"}
            </strong>{" "}
            ·{" "}
            {metrics.validated
              ? "Compared with supplied human results"
              : experiment.variant_a.actual
                ? "Waiting for a complete simulation"
                : "Prediction only — no human ground truth"}
            {run.retry_of ? " · Retry preserves completed parent results" : ""}
          </p>
          {pending ? (
            <div className="simulation-progress" role="status">
              <LoaderCircle className="spin" size={17} />
              <span>
                {run.status === "queued"
                  ? "Queued — waiting for worker"
                  : "Evaluating aggregate A/B outcomes"}
              </span>
              <strong>{run.outputs.length}/2 variants</strong>
              <progress value={run.outputs.length} max={2} />
            </div>
          ) : null}
          {run.outputs.some((o) => o.error) ? (
            <div className="platform-alert error">
              <strong>Simulation needs attention</strong>
              {run.outputs
                .filter((o) => o.error)
                .map((o) => (
                  <p key={o.variant_id}>
                    Variant {o.variant_id}: {o.error!.message} · {o.attempts}{" "}
                    {o.attempts === 1 ? "attempt" : "attempts"} ·{" "}
                    {o.error!.code}
                  </p>
                ))}
              <button
                className="button"
                disabled={busy}
                onClick={() => void retry(run.id)}
              >
                <RotateCcw size={15} />
                Retry failed variants
              </button>
              <p>
                Failures are not non-conversions. Successful results are
                preserved; retries create one linked run.
              </p>
            </div>
          ) : null}
          <div className="arm-summary-grid">
            {metrics.arms.map((a) => {
              const variant =
                a.variant === "A" ? experiment.variant_a : experiment.variant_b;
              return (
                <section className="arm-summary" key={a.variant}>
                  <h2>Variant {a.variant}</h2>
                  <p>{variant.description}</p>
                  {variant.url ? (
                    <a href={variant.url} target="_blank" rel="noreferrer">
                      View variant URL
                    </a>
                  ) : null}
                  <div className="rate-pair">
                    <div>
                      <span>Actual human conversion</span>
                      <strong className="actual-number">
                        {percent(a.actual)}
                      </strong>
                      <small>
                        {a.participants !== null
                          ? `${a.conversions!.toLocaleString()} / ${a.participants.toLocaleString()} human participants`
                          : "Human results not supplied"}
                      </small>
                    </div>
                    <div>
                      <span>Predicted conversion</span>
                      <strong className="predicted-number">
                        {percent(a.predicted)}
                      </strong>
                      <small>
                        {run.provider_id === "stub"
                          ? "Independent mock response"
                          : "Black-box response"}
                      </small>
                    </div>
                  </div>
                  <div className="arm-error">
                    <span>
                      Absolute error <strong>{pp(a.absolute_error)}</strong>
                    </span>
                    <span>
                      Signed error <strong>{pp(a.signed_error, true)}</strong>
                    </span>
                  </div>
                </section>
              );
            })}
          </div>
          {run && !pending ? (
            <details className="simulation-options">
              <summary>
                Run another evaluation or choose evaluation history
              </summary>
              {controls}
            </details>
          ) : null}
          <MetricStrip
            items={[
              {
                label: "Mean absolute conversion error",
                value: pp(metrics.mean_absolute_error),
                note: "Primary predictive-performance metric",
              },
              {
                label: "Actual absolute lift · B − A",
                value: pp(metrics.actual_lift, true),
                note: "Observed human conversion difference",
              },
              {
                label: "Predicted absolute lift · B − A",
                value: pp(metrics.predicted_lift, true),
                note: "Aggregate simulation rate difference",
              },
              {
                label: "Winner agreement",
                value:
                  metrics.winner_agreement === null
                    ? "—"
                    : metrics.winner_agreement
                      ? "Match"
                      : "Mismatch",
                note: "Observed higher rate; tie is its own outcome",
              },
            ]}
          />
          <div className="report-chart-grid">
            <section className="workspace-panel">
              <h2>Actual vs predicted conversion</h2>
              <RateChart metrics={metrics} mock={run.provider_id === "stub"} />
            </section>
            <section className="workspace-panel lift-summary">
              <h2>Lift & winner interpretation</h2>
              <dl>
                <div>
                  <dt>Actual relative lift</dt>
                  <dd>{relative(metrics.actual_relative_lift)}</dd>
                </div>
                <div>
                  <dt>Predicted relative lift</dt>
                  <dd>{relative(metrics.predicted_relative_lift)}</dd>
                </div>
                <div>
                  <dt>Absolute lift prediction error</dt>
                  <dd>{pp(metrics.lift_error)}</dd>
                </div>
                <div>
                  <dt>Mean signed conversion error</dt>
                  <dd>{pp(metrics.mean_signed_error, true)}</dd>
                </div>
                <div>
                  <dt>Observed winner</dt>
                  <dd>{winnerName(metrics.actual_winner)}</dd>
                </div>
                <div>
                  <dt>Predicted winner</dt>
                  <dd>{winnerName(metrics.predicted_winner)}</dd>
                </div>
                <div>
                  <dt>Supported human winner</dt>
                  <dd>
                    {metrics.supported_winner === "inconclusive"
                      ? "Inconclusive"
                      : winnerName(metrics.supported_winner)}
                  </dd>
                </div>
              </dl>
              <p className="caption">
                Relative lift is undefined when Variant A has zero conversions
                or ground truth is missing.
              </p>
              {metrics.lift_interval ? (
                <p className="uncertainty-note">
                  Observed lift 95% interval:{" "}
                  {pp(metrics.lift_interval[0], true)} to{" "}
                  {pp(metrics.lift_interval[1], true)}.{" "}
                  {metrics.supported_winner === "inconclusive"
                    ? "It includes zero; the higher observed rate is not a statistically supported winner."
                    : "It excludes zero under the independent-sample assumptions."}
                </p>
              ) : null}
              <p className="caption">
                Human intervals use Wilson/Newcombe methods. Synthetic
                population size does not establish confidence about real human
                behavior.
              </p>
            </section>
          </div>
          <section className="workspace-panel">
            <h2>Conversion and non-conversion</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Variant</th>
                    <th>Actual conversion</th>
                    <th>Predicted conversion</th>
                    <th>Actual not converted</th>
                    <th>Predicted not converted</th>
                    <th>Human sample</th>
                    <th>Human rate 95% interval</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.arms.map((a) => (
                    <tr key={a.variant}>
                      <td>{a.variant}</td>
                      <td>{percent(a.actual)}</td>
                      <td>{percent(a.predicted)}</td>
                      <td>{percent(a.actual_non_conversion)}</td>
                      <td>{percent(a.predicted_non_conversion)}</td>
                      <td>
                        {a.participants?.toLocaleString() || "Not supplied"}
                      </td>
                      <td>
                        {a.interval
                          ? `${percent(a.interval[0])}–${percent(a.interval[1])}`
                          : "Not available"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <details className="metric-definitions">
            <summary>Audience, reproducibility & result provenance</summary>
            <p>
              <strong>Product context:</strong> {experiment.product_context}
            </p>
            {experiment.description ? (
              <p>
                <strong>Description:</strong> {experiment.description}
              </p>
            ) : null}
            <p>
              <strong>Audience:</strong> {experiment.audience || "Not provided"}
            </p>
            <p>
              <strong>Configuration:</strong> {run.configuration_id} · seed{" "}
              {run.seed} · methodology {metrics.methodology}
            </p>
            <p>
              <strong>Provider:</strong> {run.provider_id} ·{" "}
              {run.provider_version}
            </p>
            <p>
              <strong>Run:</strong> {run.id}
            </p>
            <p>
              <strong>Executed:</strong> {run.started_at || "Not started"} →{" "}
              {run.completed_at || "Pending"}
            </p>
            {run.outputs.map((o) => (
              <p key={o.variant_id}>
                Variant {o.variant_id}: {o.attempts} attempts · {o.latency_ms}{" "}
                ms{o.reused_from ? ` · Reused from ${o.reused_from}` : ""}
                {o.response?.simulated_population_size
                  ? ` · Simulator-reported size ${o.response.simulated_population_size}`
                  : " · Simulator did not report a population size"}
              </p>
            ))}
            <p>
              No actual human counts, conversion rates, response labels or
              observed winner are included in the simulation request. Optional
              variant URLs are stored; this prototype does not browse them.
            </p>
          </details>
        </>
      ) : null}
      {byConfiguration.length ? (
        <section className="workspace-panel">
          <div className="section-heading">
            <h2>Compare this experiment’s configurations</h2>
            <Link href="/benchmarks" className="text-button">
              Cross-experiment benchmarks
            </Link>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Configuration</th>
                  <th>Seed</th>
                  <th>Mean absolute error</th>
                  <th>Signed error</th>
                  <th>Lift error</th>
                  <th>Report</th>
                </tr>
              </thead>
              <tbody>
                {byConfiguration.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <ConfigurationName id={r.configuration_id} />
                      <small>{r.provider_version}</small>
                    </td>
                    <td>{r.seed}</td>
                    <td>{pp(r.metrics?.mean_absolute_error ?? null)}</td>
                    <td>{pp(r.metrics?.mean_signed_error ?? null, true)}</td>
                    <td>{pp(r.metrics?.lift_error ?? null)}</td>
                    <td>
                      <button
                        className="text-button"
                        onClick={() => {
                          setSelected(r.id);
                          router.replace(`/experiments/${id}?run=${r.id}`, {
                            scroll: false,
                          });
                        }}
                      >
                        Inspect run
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="caption">
            Latest completed result per configuration/provider version/seed.
            Only compare rows with the same seed and experiment context.
          </p>
        </section>
      ) : null}
    </>
  );
}
