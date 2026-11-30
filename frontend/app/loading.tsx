// Shown at once while a page's data is on its way
export default function Loading() {
  return (
    <div className="grid" aria-busy="true" aria-label="Loading">
      <div className="stats">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card stat">
            <span className="sk" style={{ width: 80, height: 12 }} />
            <span className="sk" style={{ width: 48, height: 24, marginTop: 6 }} />
          </div>
        ))}
      </div>
      <div className="card">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="sk-row">
            <span className="sk" style={{ width: 70, height: 12 }} />
            <span className="sk" style={{ flex: 1, height: 12 }} />
            <span className="sk" style={{ width: 60, height: 12 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
