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
  const height = 170;
  const padBottom = 26;
  const padTop = 14;
  const chartHeight = height - padBottom - padTop;
  const slotWidth = width / sliced.length;
  const barWidth = Math.max(10, Math.min(28, slotWidth * 0.65));

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", minWidth: 320, height: "auto", display: "block" }}
        role="img"
        aria-label="Daily activity bar chart"
      >
        {sliced.map((item, idx) => {
          const barH = Math.max(2, (item.count / maxVal) * chartHeight);
          const x = idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = padTop + (chartHeight - barH);
          return (
            <g key={item.date}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={4}
                fill="var(--primary)"
                opacity={0.88}
              />
              <text
                x={x + barWidth / 2}
                y={y - 4}
                textAnchor="middle"
                fontSize="10"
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
  const maxVal = Math.max(1, ...items.map((i) => i.count));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {items.map((item) => (
        <div key={item.label}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.86rem",
              marginBottom: 4,
            }}
          >
            <span>{item.label}</span>
            <strong>{item.count}</strong>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ width: `${Math.max(4, Math.round((item.count / maxVal) * 100))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
