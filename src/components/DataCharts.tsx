import React from "react";

/** Hand-rolled SVG charts (no heavy lib). Server-safe, reduced-motion safe:
 * no animation at all, Kurangi Efek has nothing to disable here. */

export interface ChartSeries {
  label: string;
  color: string;
  values: Array<number | null>;
}

export function LineChart({
  series,
  labels,
  height = 180,
  format = (v: number) => v.toLocaleString("id-ID"),
}: {
  series: ChartSeries[];
  labels: string[];
  height?: number;
  format?: (v: number) => string;
}) {
  const width = 640;
  const pad = { l: 8, r: 8, t: 14, b: 22 };
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  if (all.length < 2) return null;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const n = Math.max(...series.map((s) => s.values.length));
  const x = (i: number) => pad.l + (i / Math.max(1, n - 1)) * (width - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / span) * (height - pad.t - pad.b);

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label={series.map((s) => s.label).join(", ")}
      >
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1={pad.l}
            x2={width - pad.r}
            y1={pad.t + f * (height - pad.t - pad.b)}
            y2={pad.t + f * (height - pad.t - pad.b)}
            stroke="#2E2C2B"
            strokeDasharray="3 5"
          />
        ))}
        {series.map((s) => {
          const pts = s.values
            .map((v, i) => (v === null ? null : `${x(i)},${y(v)}`))
            .filter(Boolean)
            .join(" ");
          const lastIdx = s.values.length - 1;
          const lastVal = s.values[lastIdx];
          return (
            <g key={s.label}>
              <polyline points={pts} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
              {s.values.map((v, i) =>
                v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r="3" fill={s.color} />
              )}
              {lastVal !== null && (
                <text x={x(lastIdx) - 4} y={y(lastVal) - 8} textAnchor="end" fill={s.color} fontSize="13" fontFamily="monospace" fontWeight="bold">
                  {format(lastVal)}
                </text>
              )}
            </g>
          );
        })}
        {labels.map((l, i) =>
          i === 0 || i === labels.length - 1 || labels.length <= 7 ? (
            <text key={i} x={x(i)} y={height - 6} textAnchor="middle" fill="#9E9A97" fontSize="11" fontFamily="monospace">
              {l}
            </text>
          ) : null
        )}
      </svg>
      <div className="mt-1 flex flex-wrap gap-4">
        {series.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

const DONUT_COLORS = ["#E32935", "#F59E0B", "#22C55E", "#FF6B73", "#9E9A97", "#524E4C"];

export function DonutChart({
  slices,
}: {
  slices: Array<{ label: string; pct: number }>;
}) {
  const r = 70;
  const c = 2 * Math.PI * r;
  const offsets = slices.map((_, i) =>
    slices.slice(0, i).reduce((a, s) => a + (s.pct / 100) * c, 0)
  );
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg viewBox="0 0 180 180" className="h-44 w-44 shrink-0 -rotate-90" role="img" aria-label="Komposisi aset">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#222222" strokeWidth="26" />
        {slices.map((s, i) => {
          const len = (s.pct / 100) * c;
          return (
            <circle
              key={s.label}
              cx="90"
              cy="90"
              r={r}
              fill="none"
              stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
              strokeWidth="26"
              strokeDasharray={`${Math.max(0, len - 2)} ${c - len + 2}`}
              strokeDashoffset={-offsets[i]}
            />
          );
        })}
      </svg>
      <ul className="w-full space-y-1.5">
        {slices.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2 font-mono text-xs">
            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <span className="flex-1 uppercase tracking-wider text-[#CFC9C4]">{s.label}</span>
            <span className="font-bold text-[#F2EFE9]">{s.pct.toFixed(1).replace(".", ",")}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
