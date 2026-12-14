import { NotConnected } from "@/components/admin/bits";
import { Columns, monthName, StarsLine, TableView } from "@/components/admin/charts";
import { pageAdmin } from "@/lib/page";
import { monthlyReport } from "@/lib/reports";

const whole = (n: number) => n.toLocaleString("en-US");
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

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="stats">
        <div className="card stat">
          <span className="stat-label">Requests sent</span>
          <span className="stat-value">{whole(sent)}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Requests that got a review</span>
          <span className="stat-value">{pct(reviewed, sent)}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Reviews published</span>
          <span className="stat-value">{whole(published)}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Average rating</span>
          <span className="stat-value">{published ? (Math.round((stars / published) * 10) / 10).toFixed(1) : "–"}</span>
        </div>
      </div>
      <p className="muted small">The last 12 months. A request counts as reviewed when the buyer reviewed at least one of its products.</p>

      <div className="card">
        <div className="card-head">
          <h2>Requests that got a review</h2>
        </div>
        <div className="card-body">
          {sent ? (
            <>
              <Columns points={conversion} max={100} ticks={[0, 50, 100]} format={(n) => `${n}%`} />
              <TableView head={["Month", "Sent", "Got a review", "Share"]} rows={rows.map((r) => [monthName(r.month), whole(r.sent), whole(r.reviewed), pct(r.reviewed, r.sent)])} />
            </>
          ) : (
            <p className="muted">No review requests were sent in the last 12 months. Turn them on in the app&apos;s settings under Review requests.</p>
          )}
        </div>
      </div>

      <div className="split" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
        <div className="card">
          <div className="card-head">
            <h2>Reviews published</h2>
          </div>
          <div className="card-body">
            <Columns
              points={rows.map((r) => ({ month: r.month, value: r.reviews, tip: `${whole(r.reviews)} ${r.reviews === 1 ? "review" : "reviews"}` }))}
              max={4}
              ticks={niceTicks(Math.max(4, ...rows.map((r) => r.reviews)))}
              format={whole}
            />
          </div>
        </div>
        <div className="card">
          <div className="card-head">
            <h2>Average rating</h2>
          </div>
          <div className="card-body">
            <StarsLine points={rows.map((r) => ({ month: r.month, value: r.average, tip: r.average === null ? "No reviews" : `${r.average.toFixed(1)} stars from ${whole(r.reviews)} ${r.reviews === 1 ? "review" : "reviews"}` }))} />
          </div>
        </div>
      </div>
      <div className="card">
        <div className="card-body">
          <TableView head={["Month", "Reviews published", "Average rating"]} rows={rows.map((r) => [monthName(r.month), whole(r.reviews), r.average === null ? "–" : r.average.toFixed(1)])} />
        </div>
      </div>
    </div>
  );
}

// 0, a middle and a top tick on round numbers
function niceTicks(max: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => s * 2 >= max) ?? Math.ceil(max / 2);
  return [0, step, step * 2];
}
