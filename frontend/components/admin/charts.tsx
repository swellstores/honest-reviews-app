import type { ReactNode } from "react";

// Small server-rendered charts for the Reports page: one series each, in the dashboard's accent, with each month's
// value on hover or keyboard focus, and the same numbers in a table below.

const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const MONTH_YEAR = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
export const monthLabel = (m: string) => MONTH.format(new Date(`${m}-01T00:00:00Z`));
export const monthName = (m: string) => MONTH_YEAR.format(new Date(`${m}-01T00:00:00Z`));

export interface Point {
  month: string;
  value: number | null;
  tip: string;
}

// Columns from a zero baseline; a month with no value shows an empty slot
export function Columns({ points, max, ticks, format }: { points: Point[]; max: number; ticks: number[]; format: (n: number) => string }) {
  const top = Math.max(max, ...points.map((p) => p.value ?? 0), 1);
  return (
    <div className="chart" role="img" aria-label="Column chart; the table below has the numbers">
      <div className="chart-plot">
        {ticks.map((t) => (
          <span key={t} className="chart-grid" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="chart-tick">{format(t)}</span>
          </span>
        ))}
        <div className="chart-cols">
          {points.map((p) => (
            <div key={p.month} className="chart-slot" tabIndex={0} aria-label={`${monthName(p.month)}: ${p.tip}`}>
              {p.value !== null && p.value > 0 && <span className="chart-bar" style={{ height: `${(p.value / top) * 100}%` }} />}
              <span className="chart-tip">
                <strong>{monthName(p.month)}</strong>
                <br />
                {p.tip}
              </span>
            </div>
          ))}
        </div>
      </div>
      <Months points={points} />
    </div>
  );
}

// A 2px line over 1 to 5 stars, broken where a month has no reviews, with a dot on each month that has a value
export function StarsLine({ points }: { points: Point[] }) {
  const w = 600;
  const hgt = 160;
  const x = (i: number) => ((i + 0.5) / points.length) * w;
  const y = (v: number) => hgt - ((v - 1) / 4) * hgt;
  const runs: string[] = [];
  let run = "";
  points.forEach((p, i) => {
    if (p.value === null) {
      if (run) runs.push(run);
      run = "";
    } else run += `${run ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`;
  });
  if (run) runs.push(run);
  return (
    <div className="chart" role="img" aria-label="Line chart of the average rating; the table below has the numbers">
      <div className="chart-plot">
        {[1, 2, 3, 4, 5].map((t) => (
          <span key={t} className="chart-grid" style={{ bottom: `${((t - 1) / 4) * 100}%` }}>
            <span className="chart-tick">{t} ★</span>
          </span>
        ))}
        <svg className="chart-svg" viewBox={`0 0 ${w} ${hgt}`} preserveAspectRatio="none" aria-hidden="true">
          {runs.map((d) => (
            <path key={d} d={d} fill="none" stroke="var(--swell-dashboard-accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <div className="chart-cols">
          {points.map((p) => (
            <div key={p.month} className="chart-slot" tabIndex={0} aria-label={`${monthName(p.month)}: ${p.tip}`}>
              {p.value !== null && <span className="chart-dot" style={{ bottom: `${((p.value - 1) / 4) * 100}%` }} />}
              <span className="chart-tip">
                <strong>{monthName(p.month)}</strong>
                <br />
                {p.tip}
              </span>
            </div>
          ))}
        </div>
      </div>
      <Months points={points} />
    </div>
  );
}

function Months({ points }: { points: Point[] }) {
  return (
    <div className="chart-months" aria-hidden="true">
      {points.map((p, i) => (
        <span key={p.month}>{(points.length - 1 - i) % 2 === 0 ? monthLabel(p.month) : ""}</span>
      ))}
    </div>
  );
}

export function TableView({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <details className="chart-table">
      <summary className="small">Show as a table</summary>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
