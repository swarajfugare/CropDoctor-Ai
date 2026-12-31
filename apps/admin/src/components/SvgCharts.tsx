"use client";

export function DailyBarChart({
  data,
  emptyLabel = "No activity recorded in this range.",
}: {
  data: Array<{ date: string; count: number }>;
  emptyLabel?: string;
}) {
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
          <linearGradient id="cropBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16a34a" />
            <stop offset="100%" stopColor="#14532d" />
          </linearGradient>
        </defs>
        {sliced.map((item, idx) => {
          const barH = Math.max(3, (item.count / maxVal) * chartHeight);
          const x = idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = padTop + (chartHeight - barH);
          return (
            <g key={item.date}>
              <title>{`${item.date}: ${item.count}`}</title>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={5}
                fill="url(#cropBarGrad)"
              />
              <text
                x={x + barWidth / 2}
                y={y - 5}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="var(--text)"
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
