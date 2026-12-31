export default function LocalizedLoading() {
  return (
    <div className="container" style={{ paddingBlock: 48 }} aria-busy="true" aria-label="Loading">
      <div
        style={{
          height: 36,
          width: "45%",
          borderRadius: 10,
          background: "#e5e7eb",
          marginBottom: 16,
        }}
      />
      <div
        style={{
          height: 18,
          width: "70%",
          borderRadius: 8,
          background: "#f3f4f6",
          marginBottom: 32,
        }}
      />
      <div className="grid-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card" style={{ minHeight: 160, background: "#f9fafb" }} />
        ))}
      </div>
    </div>
  );
}
