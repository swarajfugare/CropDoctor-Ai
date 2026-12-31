"use client";

import { useId } from "react";

export function DailyBarChart({
  data,
  emptyLabel = "No activity recorded in this range.",
}: {
  data: Array<{ date: string; count: number }>;
  emptyLabel?: string;
}) {
  const gradId = useId().replace(/:/g, "");
  if (!data || data.length === 0) {
    return <p className="muted">{emptyLabel}</p>;
  }
  const sliced = data.slice(-14);
  const maxVal = Math.max(1, ...sliced.map((d) => d.count));
  const width = 560;
  const height = 180;
  const padBottom = 28;
  const padTop = 18;
  const chartHeight = height - padBottom - padTop;
  const slotWidth = width / sliced.length;
  const barWidth = Math.max(12, Math.min(28, slotWidth * 0.62));

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", minWidth: 300, height: "auto", display: "block" }}
        role="img"
        aria-label="Daily activity bar chart"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16a34a" />
            <stop offset="100%" stopColor="#14532d" />
          </linearGradient>
        </defs>
        {sliced.map((item, idx) => {
          const barH = item.count <= 0 ? 0 : Math.max(4, (item.count / maxVal) * chartHeight);
          const x = idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = padTop + (chartHeight - barH);
          return (
            <g key={item.date}>
              <title>{`${item.date}: ${item.count}`}</title>
              {barH > 0 && (
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barH}
                  rx={5}
                  fill={`url(#${gradId})`}
                />
              )}
              <text
                x={x + barWidth / 2}
                y={barH > 0 ? y - 5 : padTop + chartHeight - 5}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill={item.count > 0 ? "var(--text)" : "var(--muted)"}
              >
                {item.count}
              </text>
              <text
                x={x + barWidth / 2}
                y={height - 6}
                textAnchor="middle"
                fontSize="9"
                fill="var(--muted)"
              >
                {item.date.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function HorizontalDistribution({
  items,
  emptyLabel = "No records found.",
}: {
  items: Array<{ label: string; count: number }>;
  emptyLabel?: string;
}) {
  if (!items || items.length === 0) {
    return <p className="muted">{emptyLabel}</p>;
  }
  const top = items.slice(0, 8);
  const max = Math.max(1, ...top.map((i) => i.count));
  return (
    <div style={{ display: "grid", gap: 11 }}>
      {top.map((item) => {
        const pct = Math.max(6, Math.round((item.count / max) * 100));
        return (
          <div key={item.label} style={{ display: "grid", gap: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
              <span style={{ fontWeight: 600 }}>{item.label}</span>
              <span style={{ fontWeight: 700, color: "var(--primary)" }}>{item.count}</span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 999,
                background: "#edf3ee",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: "linear-gradient(90deg, #16a34a 0%, #14532d 100%)",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const DONUT_COLORS = ["#14532d", "#16a34a", "#84cc16", "#d97706", "#0284c7", "#64748b"];

export function DonutChart({
  items,
  emptyLabel = "No distribution data available.",
}: {
  items: Array<{ label: string; count: number }>;
  emptyLabel?: string;
}) {
  const valid = (items ?? []).filter((i) => i.count > 0);
  if (valid.length === 0) {
    return <p className="muted">{emptyLabel}</p>;
  }
  const total = valid.reduce((sum, i) => sum + i.count, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
      <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Distribution donut chart">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#edf3ee" strokeWidth="18" />
        {valid.slice(0, 6).map((item, idx) => {
          const frac = item.count / total;
          const dash = frac * c;
          const el = (
            <circle
              key={item.label}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
              strokeWidth="18"
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            >
              <title>{`${item.label}: ${item.count}`}</title>
            </circle>
          );
          offset += dash;
          return el;
        })}
        <text x="70" y="68" textAnchor="middle" fontSize="18" fontWeight="800" fill="var(--primary)">
          {total}
        </text>
        <text x="70" y="84" textAnchor="middle" fontSize="10" fill="var(--muted)">
          Total
        </text>
      </svg>

      <div style={{ display: "grid", gap: 6, flex: "1 1 160px" }}>
        {valid.slice(0, 6).map((item, idx) => (
          <div key={item.label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.85rem" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  background: DONUT_COLORS[idx % DONUT_COLORS.length],
                }}
              />
              <span>{item.label}</span>
            </span>
            <strong>{item.count}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LineTrendChart({
  data,
  emptyLabel = "No trend data recorded in this range.",
  seriesLabel = "Scans",
}: {
  data: Array<{ date: string; count: number }>;
  emptyLabel?: string;
  seriesLabel?: string;
}) {
  const areaGradId = useId().replace(/:/g, "");
  if (!data || data.length === 0) {
    return <p className="muted">{emptyLabel}</p>;
  }

  const ordered = [...data]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  const width = 560;
  const height = 200;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const maxVal = Math.max(1, ...ordered.map((d) => Number(d.count) || 0));

  const points = ordered.map((d, idx) => {
    const val = Number(d.count) || 0;
    const x = ordered.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (ordered.length - 1)) * plotW;
    const y = padTop + plotH - (val / maxVal) * plotH;
    return { ...d, count: val, x, y };
  });

  const polylinePts = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath =
    points.length > 1
      ? `M ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} ` +
        points.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") +
        ` L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  const ticks = Array.from(new Set([0, Math.round(maxVal / 2), maxVal]));

  return (
    <div style={{ width: "100%", minHeight: 200, overflowX: "auto" }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", minWidth: 320, height: "auto", display: "block" }}
        role="img"
        aria-label={`${seriesLabel} trend chart`}
      >
        <defs>
          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16a34a" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#16a34a" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map((tick, i) => {
          const y = padTop + plotH - (tick / maxVal) * plotH;
          return (
            <g key={`tick-${i}`}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#e6efe8" strokeWidth="1" />
              <text x={padLeft - 6} y={y + 3} textAnchor="end" fontSize="10" fill="var(--muted)">
                {tick}
              </text>
            </g>
          );
        })}

        {points.length > 1 && (
          <>
            <path d={areaPath} fill={`url(#${areaGradId})`} />
            <polyline
              fill="none"
              stroke="#14532d"
              strokeWidth="2.75"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polylinePts}
            />
          </>
        )}

        {points.map((p, idx) => {
          const showLabel = points.length <= 7 || idx === 0 || idx === points.length - 1 || idx % 2 === 0;
          return (
            <g key={p.date}>
              <title>{`${p.date} — ${seriesLabel}: ${p.count}`}</title>
              <circle cx={p.x} cy={p.y} r="4.5" fill="#16a34a" stroke="#ffffff" strokeWidth="2" />
              {showLabel && (
                <text x={p.x} y={height - 8} textAnchor="middle" fontSize="9.5" fill="var(--muted)">
                  {p.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {points.length === 1 && (
        <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
          Single data point recorded ({points[0].date}: {points[0].count}). Additional days are needed to display a trend line.
        </p>
      )}
    </div>
  );
}
