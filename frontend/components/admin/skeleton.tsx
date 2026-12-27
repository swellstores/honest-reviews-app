// The shapes a page loads in, close to what then takes their place
const bar = (width: number | string, height = 12) => <span className="sk" style={{ width, height }} />;
const times = (count: number) => Array.from({ length: count }, (_, i) => i);

export function Numbers({ count }: { count: number }) {
  return (
    <div className="stats">
      {times(count).map((i) => (
        <div key={i} className="stat" style={{ gap: 8 }}>
          {bar(84)}
          {bar(48, 22)}
        </div>
      ))}
    </div>
  );
}

// A list, under its toolbar (as wide as its controls) or else its title
export function Rows({ count = 6, check, toolbar }: { count?: number; check?: boolean; toolbar?: number }) {
  return (
    <div className="card">
      {toolbar ? <div className="toolbar">{bar(`min(100%, ${toolbar}px)`, 34)}</div> : <div className="card-head lined">{bar(130, 23)}</div>}
      {times(count).map((i) => (
        <div key={i} className="sk-row">
          {check && bar(16, 16)}
          <span className="grow stack" style={{ gap: 8 }}>
            {bar(`${34 + ((i * 17) % 22)}%`)}
            {bar(`${52 + ((i * 11) % 30)}%`)}
          </span>
          {bar(72, 21)}
        </div>
      ))}
    </div>
  );
}

export function Block({ height }: { height: number }) {
  return (
    <div className="card">
      <div className="card-head">{bar(160, 16)}</div>
      <div className="card-body">{bar("100%", height)}</div>
    </div>
  );
}

export function Line() {
  return bar("min(100%, 420px)");
}

export function Loading({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid" aria-busy="true" role="status" aria-label="Loading">
      {children}
    </div>
  );
}
