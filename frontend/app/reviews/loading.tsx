export default function Loading() {
  return (
    <div className="card" aria-busy="true" aria-label="Loading reviews">
      <div className="toolbar">
        <span className="sk" style={{ width: 300, height: 32 }} />
        <span className="sk" style={{ width: 220, height: 26 }} />
      </div>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="sk-row">
          <span className="sk" style={{ width: 16, height: 16 }} />
          <span style={{ flex: 1, display: "grid", gap: 6 }}>
            <span className="sk" style={{ width: "40%", height: 12 }} />
            <span className="sk" style={{ width: "70%", height: 12 }} />
          </span>
          <span className="sk" style={{ width: 120, height: 12 }} />
          <span className="sk" style={{ width: 64, height: 20 }} />
        </div>
      ))}
    </div>
  );
}
