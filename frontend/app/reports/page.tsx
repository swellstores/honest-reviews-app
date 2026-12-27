import Link from "next/link";
import { NotConnected, plural } from "@/components/admin/bits";
import { Columns, monthName, StarsLine } from "@/components/admin/charts";
import { pageAdmin } from "@/lib/page";
import { monthlyReport } from "@/lib/reports";

const whole = (n: number) => n.toLocaleString("en-US");
const short = new Intl.NumberFormat("en-US", { notation: "compact" }).format;
const pct = (part: number, all: number) => (all ? `${Math.round((part / all) * 100)}%` : "–");

// Reports: how review requests turn into reviews, and how reviews and ratings move, over the last 12 months
export default async function ReportsPage() {
  const admin = await pageAdmin();
  if (!admin) return <NotConnected />;
  const rows = await monthlyReport(admin.backend, admin.context);
  const sent = rows.reduce((s, r) => s + r.sent, 0);
  const reviewed = rows.reduce((s, r) => s + r.reviewed, 0);
  const published = rows.reduce((s, r) => s + r.reviews, 0);
  const stars = rows.reduce((s, r) => s + (r.average ?? 0) * r.reviews, 0);
  const conversion = rows.map((r) => ({
    month: r.month,
    value: r.sent ? Math.round((r.reviewed / r.sent) * 100) : null,
    tip: r.sent ? `${pct(r.reviewed, r.sent)} of ${whole(r.sent)} ${r.sent === 1 ? "request" : "requests"} got a review` : "No requests sent",
  }));

  if (!sent && !published) {
    return (
      <div className="card empty">
        <h2>Nothing to report for the last 12 months</h2>
        <p>Monthly numbers appear here once review requests are sent or reviews are published.</p>
        <Link className="btn" href="/requests">
          Ask buyers for reviews
        </Link>
      </div>
    );
  }

  return (
    <div className="grid">
      <p className="secondary">The last 12 months.</p>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">Requests sent</span>
          <span className="stat-value">{whole(sent)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Requests that got a review</span>
          <span className="stat-value">{pct(reviewed, sent)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Reviews published</span>
          <span className="stat-value">{whole(published)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Average rating</span>
          <span className="stat-value">{published ? (Math.round((stars / published) * 10) / 10).toFixed(1) : "–"}</span>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>Requests that got a review</h2>
        </div>
        <div className="card-body">
          {sent ? (
            <Columns label="Requests that got a review" points={conversion} ticks={[0, 50, 100]} format={(n) => `${n}%`} />
          ) : (
            <p className="muted">No review requests were sent in the last 12 months. Turn them on in the app&apos;s settings under Review requests.</p>
          )}
        </div>
      </div>

      <div className="halves">
        <div className="card">
          <div className="card-head">
            <h2>Reviews published</h2>
          </div>
          <div className="card-body">
            <Columns
              label="Reviews published"
              points={rows.map((r) => ({ month: r.month, value: r.reviews, tip: plural(r.reviews, "review") }))}
              ticks={niceTicks(Math.max(4, ...rows.map((r) => r.reviews)))}
              format={short}
            />
          </div>
        </div>
        <div className="card">
          <div className="card-head">
            <h2>Average rating</h2>
          </div>
          <div className="card-body">
            <StarsLine
              label="Average rating"
              points={rows.map((r) => ({ month: r.month, value: r.average, tip: r.average === null ? "No reviews" : `${r.average.toFixed(1)} stars from ${plural(r.reviews, "review")}` }))}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head lined">
          <h2>By month</h2>
        </div>
        <div className="scroll" tabIndex={0} role="region" aria-label="By month">
          <table className="tbl months">
            <thead>
              <tr>
                <th>Month</th>
                <th className="num">Requests sent</th>
                <th className="num">Got a review</th>
                <th className="num">Share</th>
                <th className="num">Reviews published</th>
                <th className="num">Average rating</th>
              </tr>
            </thead>
            <tbody>
              {rows
                .slice()
                .reverse()
                .map((r) => (
                  <tr key={r.month}>
                    <td className="nowrap">{monthName(r.month)}</td>
                    <td className="num">{whole(r.sent)}</td>
                    <td className="num">{whole(r.reviewed)}</td>
                    <td className="num">{pct(r.reviewed, r.sent)}</td>
                    <td className="num">{whole(r.reviews)}</td>
                    <td className="num">{r.average === null ? "–" : r.average.toFixed(1)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="secondary small">A request got a review when the buyer reviewed at least one of its products.</p>
    </div>
  );
}

// 0, a middle and a top tick on round numbers
function niceTicks(max: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => s * 2 >= max) ?? Math.ceil(max / 2);
  return [0, step, step * 2];
}
