import type { RunDetail } from "@/lib/types";
export function ExperimentDetails({ data }: { data: RunDetail }) {
  const { run, simulations } = data;
  return (
    <details className="experiment-details">
      <summary>Experiment setup & simulator details</summary>
      <div className="experiment-grid">
        <div>
          <h3>Variant A</h3>
          <p>{run.config.scenario_a}</p>
        </div>
        <div>
          <h3>Variant B</h3>
          <p>{run.config.scenario_b}</p>
        </div>
      </div>
      <h3>Audience</h3>
      <p>{run.config.audience}</p>
      <p className="caption">
        {run.config.population_size.toLocaleString()} synthetic people per
        variant · {run.config.adapterVersion} ·{" "}
        {run.config.mode === "stub"
          ? "Deterministic stub with illustrative base rates"
          : "External black-box service"}
      </p>
      <p className="caption">
        The simulator receives only the scenario, audience description, variant,
        population size and request ID. Observed customer responses and
        conversion labels stay in the evaluation platform.
      </p>
      <div className="simulation-diagnostics">
        {simulations.map((s) => (
          <p key={s.variant}>
            <strong>Variant {s.variant}</strong> · {s.attempts}{" "}
            {s.attempts === 1 ? "attempt" : "attempts"} · {s.latency_ms} ms
            {s.error ? (
              <span className="error-text"> · {s.error}</span>
            ) : (
              " · Simulation saved"
            )}
          </p>
        ))}
      </div>
      <p className="caption mono">Run {run.id}</p>
    </details>
  );
}
