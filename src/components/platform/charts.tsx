import type { EvaluationMetrics } from "@/evaluation/domain";
import type { buildBenchmarks } from "@/evaluation/benchmarks";
import { percent, pp } from "@/lib/format";
const series = ["#3e53ce", "#687a24", "#a05a3a", "#7958a4"];
export function RateChart({
  metrics,
  mock = true,
}: {
  metrics: EvaluationMetrics;
  mock?: boolean;
}) {
  const max = Math.min(
      1,
      Math.max(
        0.2,
        ...metrics.arms.flatMap((a) => [
          a.actual || 0,
          a.predicted || 0,
          a.interval?.[1] || 0,
        ]),
      ) * 1.15,
    ),
    y = (n: number) => 212 - (n / max) * 170;
  return (
    <div className="rate-chart">
      <div className="chart-legend">
        <span>
          <i style={{ background: series[0] }} />
          Actual humans
        </span>
        <span>
          <i style={{ background: series[1] }} />
          {mock ? "Predicted (mock)" : "Predicted (API)"}
        </span>
      </div>
      <svg
        viewBox="0 0 560 260"
        role="img"
        aria-label={metrics.arms
          .map(
            (a) =>
              `Variant ${a.variant}, actual ${percent(a.actual)}, predicted ${percent(a.predicted)}`,
          )
          .join(". ")}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line
              x1="48"
              x2="542"
              y1={y((i * max) / 4)}
              y2={y((i * max) / 4)}
              stroke="#e6e8f0"
            />
            <text x="37" y={y((i * max) / 4) + 4} textAnchor="end">
              {Math.round((i * max * 100) / 4)}%
            </text>
          </g>
        ))}
        {metrics.arms.map((a, i) => {
          const x = 124 + i * 240;
          return (
            <g key={a.variant}>
              {a.actual !== null ? (
                <>
                  <rect
                    x={x - 22}
                    y={y(a.actual)}
                    width="58"
                    height={212 - y(a.actual)}
                    rx="3"
                    fill={series[0]}
                  />
                  <text
                    x={x + 6}
                    y={y(a.interval?.[1] || a.actual) - 10}
                    textAnchor="middle"
                    className="value-label"
                  >
                    {percent(a.actual)}
                  </text>
                  {a.interval ? (
                    <>
                      <line
                        x1={x + 7}
                        x2={x + 7}
                        y1={y(a.interval[0])}
                        y2={y(a.interval[1])}
                        stroke="#222c77"
                        strokeWidth="1.5"
                      />
                      <line
                        x1={x + 2}
                        x2={x + 12}
                        y1={y(a.interval[1])}
                        y2={y(a.interval[1])}
                        stroke="#222c77"
                      />
                    </>
                  ) : null}
                </>
              ) : null}
              {a.predicted !== null ? (
                <>
                  <rect
                    x={x + 46}
                    y={y(a.predicted)}
                    width="58"
                    height={212 - y(a.predicted)}
                    rx="3"
                    fill={series[1]}
                  />
                  <text
                    x={x + 75}
                    y={y(a.predicted) - 10}
                    textAnchor="middle"
                    className="value-label"
                  >
                    {percent(a.predicted)}
                  </text>
                </>
              ) : null}
              <text x={x + 40} y="243" textAnchor="middle">
                Variant {a.variant}
              </text>
            </g>
          );
        })}
      </svg>
      <p>Whiskers represent observed human uncertainty only.</p>
    </div>
  );
}
export function TrendChart({
  trend,
}: {
  trend: ReturnType<typeof buildBenchmarks>["trend"];
}) {
  if (!trend.length)
    return (
      <p className="chart-empty">
        Complete a validated evaluation to build the historical trend.
      </p>
    );
  const configs = [
    ...new Set(trend.flatMap((t) => t.groups.map((g) => g.configuration_id))),
  ];
  const max =
    Math.max(
      0.02,
      ...trend.flatMap((t) => t.groups.map((g) => g.mean_absolute_error || 0)),
    ) * 1.25;
  const x = (i: number) =>
      64 + (trend.length === 1 ? 0 : (i / (trend.length - 1)) * 780),
    y = (n: number) => 208 - (n / max) * 160;
  return (
    <div className="trend-chart">
      <div className="chart-legend">
        {configs.map((c, i) => (
          <span key={c}>
            <i style={{ background: series[i % series.length] }} />
            {c}
          </span>
        ))}
      </div>
      <svg
        viewBox="0 0 900 260"
        role="img"
        aria-label="Monthly mean absolute conversion prediction error in percentage points"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line
              x1="64"
              x2="844"
              y1={y((i * max) / 4)}
              y2={y((i * max) / 4)}
              stroke="#e6e8f0"
            />
            <text x="49" y={y((i * max) / 4) + 4} textAnchor="end">
              {pp((i * max) / 4)}
            </text>
          </g>
        ))}
        {trend.map((t, i) => (
          <text key={t.month} x={x(i)} y="242" textAnchor="middle">
            {t.month}
          </text>
        ))}
        {configs.map((c, index) => {
          const points = trend.flatMap((t, i) => {
            const group = t.groups.find((g) => g.configuration_id === c);
            return group?.mean_absolute_error !== null &&
              group?.mean_absolute_error !== undefined
              ? [
                  {
                    x: x(i),
                    y: y(group.mean_absolute_error),
                    value: group.mean_absolute_error,
                  },
                ]
              : [];
          });
          return (
            <g key={c}>
              <polyline
                fill="none"
                stroke={series[index % series.length]}
                strokeWidth="2.5"
                points={points.map((p) => `${p.x},${p.y}`).join(" ")}
              />
              {points.map((p, i) => (
                <g key={i}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="4"
                    fill={series[index % series.length]}
                  />
                  <text
                    x={p.x}
                    y={p.y - 13}
                    textAnchor="middle"
                    className="value-label"
                  >
                    {pp(p.value)}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
