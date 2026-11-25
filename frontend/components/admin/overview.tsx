"use client";

import { useEffect, useState } from "react";
import { SwellButton, SwellCard, SwellSkeleton, SwellStatus, SwellText } from "@swell/swell-ui/react";
import type { AdminReview } from "@/lib/admin";
import { api, formatDate, Shell, Stars, StatusBadge } from "./shared";

interface Overview {
  counts: { pending: number; published: number; hidden: number; thisMonth: number; waiting: number };
  rating: number;
  stars: { stars: number; published: number; hidden: number; publishedRate: number | null }[];
  newest: AdminReview[];
  lowest: { id: string; name: string; image: string | null; rating: number; count: number }[];
}

export default function OverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Overview>("/overview").then(setData, (e) => setError(e.message));
  }, []);

  return (
    <Shell
      title="Reviews overview"
      current="/"
      actions={
        <SwellButton href="/reviews?status=submitted" size="small">
          Review pending
        </SwellButton>
      }
    >
      {error && <SwellStatus type="danger">{error}</SwellStatus>}
      {!data && !error && <SwellSkeleton appearance="card" size="large" />}
      {data && (
        <>
          {data.counts.waiting > 0 && (
            <SwellStatus type="warning">
              {data.counts.waiting} {data.counts.waiting === 1 ? "review has" : "reviews have"} waited more than 7 days.{" "}
              <a href="/reviews?waiting=1">Review them</a>: reviews left pending can look like hiding negative feedback.
            </SwellStatus>
          )}
          <div className="cards">
            <Stat label="Average rating" value={data.rating ? data.rating.toFixed(1) : "–"} extra={data.rating ? <Stars rating={data.rating} /> : null} />
            <Stat label="Published" value={data.counts.published} href="/reviews?status=approved" />
            <Stat label="Pending" value={data.counts.pending} href="/reviews?status=submitted" />
            <Stat label="Hidden" value={data.counts.hidden} href="/reviews?status=rejected" />
            <Stat label="New this month" value={data.counts.thisMonth} />
          </div>
          <div className="two">
            <SwellCard>
              <div className="stack" style={{ padding: 16 }}>
                <SwellText type="heading" level={2}>
                  Newest reviews
                </SwellText>
                {!data.newest.length && <p className="muted">No reviews yet. Add the Product reviews block to your product pages in your storefront editor, or import reviews from another app.</p>}
                <table className="list">
                  <tbody>
                    {data.newest.map((r) => (
                      <tr key={r.id} className="clickable" onClick={() => (window.location.href = `/reviews/${r.id}`)}>
                        <td>
                          <Stars rating={r.rating} />
                          <div>
                            <a href={`/reviews/${r.id}`}>{r.title || r.body.slice(0, 60)}</a>
                          </div>
                          <div className="small muted">
                            {r.name} · {r.product?.name} · {formatDate(r.date_created)}
                          </div>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SwellCard>
            <div className="stack">
              <SwellCard>
                <div className="stack" style={{ padding: 16 }}>
                  <SwellText type="heading" level={2}>
                    By stars
                  </SwellText>
                  {data.stars
                    .slice()
                    .reverse()
                    .map((s) => {
                      const pct = data.counts.published ? Math.round((s.published / data.counts.published) * 100) : 0;
                      return (
                        <div key={s.stars} className="bar" title={`${s.published} published, ${s.hidden} hidden`}>
                          <span>{s.stars} ★</span>
                          <span className="track">
                            <span className="fill" style={{ display: "block", width: `${pct}%` }} />
                          </span>
                          <span className="muted">{s.published}</span>
                        </div>
                      );
                    })}
                  <p className="small muted">
                    Published share of decided reviews:{" "}
                    {data.stars.map((s) => `${s.stars}★ ${s.publishedRate === null ? "–" : `${s.publishedRate}%`}`).join(" · ")}. If low-star reviews are
                    published far less often, check your hide reasons.
                  </p>
                </div>
              </SwellCard>
              <SwellCard>
                <div className="stack" style={{ padding: 16 }}>
                  <SwellText type="heading" level={2}>
                    Lowest-rated products
                  </SwellText>
                  {!data.lowest.length && <p className="muted">No rated products yet.</p>}
                  {data.lowest.map((p) => (
                    <div key={p.id} className="row spread">
                      <a href={`/reviews?product=${p.id}`}>{p.name}</a>
                      <span className="row">
                        <Stars rating={p.rating} /> <span className="muted small">({p.count})</span>
                      </span>
                    </div>
                  ))}
                </div>
              </SwellCard>
            </div>
          </div>
        </>
      )}
    </Shell>
  );
}

function Stat({ label, value, href, extra }: { label: string; value: number | string; href?: string; extra?: React.ReactNode }) {
  const body = (
    <div className="stack" style={{ padding: 16, gap: 4 }}>
      <span className="muted small">{label}</span>
      <span className="big">{value}</span>
      {extra}
    </div>
  );
  return <SwellCard>{href ? <a href={href} style={{ textDecoration: "none" }}>{body}</a> : body}</SwellCard>;
}
