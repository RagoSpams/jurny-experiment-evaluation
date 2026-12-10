import type { EvaluationRun, PlatformData } from "./domain";
export type BenchmarkEntry = EvaluationRun & {
  context_key: string;
  date: string;
};
const mean = (items: number[]) =>
  items.length ? items.reduce((a, b) => a + b, 0) / items.length : null;
export function summarize(entries: BenchmarkEntry[]) {
  return {
    evaluations: entries.length,
    experiments: new Set(entries.map((e) => e.experiment_id)).size,
    mean_absolute_error: mean(
      entries.map((e) => e.metrics!.mean_absolute_error!),
    ),
    mean_signed_error: mean(entries.map((e) => e.metrics!.mean_signed_error!)),
    mean_lift_error: mean(entries.map((e) => e.metrics!.lift_error!)),
    winner_agreement: mean(
      entries.map((e) => (e.metrics!.winner_agreement ? 1 : 0)),
    ),
  };
}
export function buildBenchmarks(
  data: PlatformData,
  filters: { from?: string; to?: string; configurations?: string[] } = {},
) {
  const experiments = data.experiments.filter(
    (e) =>
      (!filters.from || e.occurred_on >= filters.from) &&
      (!filters.to || e.occurred_on <= filters.to),
  );
  const ids = new Set(experiments.map((e) => e.id));
  const runs = data.runs.filter(
    (r) =>
      ids.has(r.experiment_id) &&
      (!filters.configurations?.length ||
        filters.configurations.includes(r.configuration_id)),
  );
  const latest = new Map<string, EvaluationRun>();
  for (const run of [...runs].sort(
    (a, b) =>
      b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id),
  )) {
    if (run.status !== "completed" || !run.metrics?.validated) continue;
    const key = `${run.experiment_id}|${run.provider_id}|${run.provider_version}|${run.configuration_id}`;
    if (!latest.has(key)) latest.set(key, run);
  }
  const entries: BenchmarkEntry[] = [...latest.values()].map((r) => ({
    ...r,
    context_key: `${r.experiment_id}|${r.snapshot.version}|${r.seed}`,
    date: r.snapshot.occurred_on,
  }));
  const groupKey = (r: EvaluationRun) =>
    `${r.provider_id}|${r.provider_version}|${r.configuration_id}`;
  const keys = [...new Set(entries.map(groupKey))];
  const missingConfigurations = (filters.configurations || []).filter(
    (c) => !entries.some((e) => e.configuration_id === c),
  );
  const common =
    keys.length && !missingConfigurations.length
      ? entries
          .filter((e) =>
            keys.every((k) =>
              entries.some(
                (o) => groupKey(o) === k && o.context_key === e.context_key,
              ),
            ),
          )
          .map((e) => e.context_key)
      : [];
  const commonSet = new Set(common);
  const groups = keys
    .map((key) => {
      const own = entries.filter((e) => groupKey(e) === key),
        comparable = own.filter((e) => commonSet.has(e.context_key));
      return {
        key,
        configuration_id: own[0].configuration_id,
        provider_version: own[0].provider_version,
        coverage: own.length,
        all: summarize(own),
        comparable: summarize(comparable),
      };
    })
    .concat(
      missingConfigurations.map((configuration_id) => ({
        key: `missing|${configuration_id}`,
        configuration_id,
        provider_version: "No completed coverage",
        coverage: 0,
        all: summarize([]),
        comparable: summarize([]),
      })),
    )
    .sort(
      (a, b) =>
        (a.comparable.mean_absolute_error ?? Infinity) -
        (b.comparable.mean_absolute_error ?? Infinity),
    );
  const months = [...new Set(entries.map((e) => e.date.slice(0, 7)))].sort();
  const trend = months.map((month) => ({
    month,
    ...summarize(entries.filter((e) => e.date.startsWith(month))),
    groups: groups.map((g) => ({
      key: g.key,
      configuration_id: g.configuration_id,
      ...summarize(
        entries.filter(
          (e) => e.date.startsWith(month) && groupKey(e) === g.key,
        ),
      ),
    })),
  }));
  return {
    experiments: experiments.length,
    completed_evaluations: runs.filter((r) => r.status === "completed").length,
    excluded_prediction_only: runs.filter(
      (r) => r.status === "completed" && !r.metrics?.validated,
    ).length,
    overall: summarize(entries),
    entries,
    groups,
    common_experiments: new Set(
      entries
        .filter((e) => commonSet.has(e.context_key))
        .map((e) => e.experiment_id),
    ).size,
    trend,
    recent: trend.at(-1) || null,
    previous: trend.at(-2) || null,
    methodology:
      "Macro-average of the latest completed, validated evaluation per immutable experiment/provider-version/configuration. Both variant errors have equal weight. Ranking uses the intersection of experiment version and seed coverage; prediction-only and failed runs are excluded.",
  };
}
