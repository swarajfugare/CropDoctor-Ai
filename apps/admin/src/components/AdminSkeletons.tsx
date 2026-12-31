"use client";

export function SkeletonGridCards({ count = 4 }: { count?: number }) {
  return (
    <div className="grid">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card" aria-hidden="true">
          <div
            style={{
              height: 14,
              width: "55%",
              borderRadius: 6,
              background: "#e5e7eb",
              marginBottom: 12,
            }}
          />
          <div
            style={{
              height: 28,
              width: "40%",
              borderRadius: 8,
              background: "#f3f4f6",
            }}
          />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTableRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card" aria-hidden="true">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: "flex",
            gap: 12,
            padding: "12px 0",
            borderBottom: idx === rows - 1 ? "none" : "1px solid #f3f4f6",
          }}
        >
          <div style={{ height: 16, width: "26%", borderRadius: 6, background: "#e5e7eb" }} />
          <div style={{ height: 16, width: "32%", borderRadius: 6, background: "#f3f4f6" }} />
          <div style={{ height: 16, width: "18%", borderRadius: 6, background: "#e5e7eb" }} />
          <div style={{ height: 16, width: "16%", borderRadius: 6, background: "#f3f4f6" }} />
        </div>
      ))}
    </div>
  );
}
