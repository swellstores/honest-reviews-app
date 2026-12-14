import Link from "next/link";
import AiSummaries from "@/components/admin/ai-summaries";
import { formatDate, NotConnected, plural, Stars, StatusBadge, Thumb } from "@/components/admin/bits";
import { overview } from "@/lib/admin";
import { pageAdmin } from "@/lib/page";

// Overview: what needs attention first, then how reviews are doing. Rendered on the server with its data.
export default async function OverviewPage() {
  const admin = await pageAdmin();
  if (!admin) return <NotConnected />;
  const data = await overview(admin.backend, admin.context);
  const { counts } = data;
  const total = counts.published + counts.pending + counts.hidden;

  if (!total) {
    return (
      <div className="card empty">
        <h3>No reviews yet</h3>
        <p className="muted" style={{ maxWidth: 460 }}>
          Add the Product reviews block to your product pages in your storefront editor, so shoppers can write reviews. Coming from another app? Bring
          your reviews with you.
        </p>
        <div className="row" style={{ marginTop: 8 }}>
          <Link className="btn primary" href="/import">
            Import reviews
          </Link>
          <Link className="btn" href="/requests">
            Ask buyers for reviews
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid">
      {counts.pending > 0 && (
        <div className="notice warn">
          <span>
            <span className="strong">{plural(counts.pending, "review")}</span> {counts.pending === 1 ? "is" : "are"} waiting for your approval
            {counts.waiting > 0 && `, ${counts.waiting} for more than 7 days. Reviews left waiting can look like hiding negative feedback`}.
          </span>
          <Link className="btn primary" href="/reviews?status=submitted">
            Review now
          </Link>
        </div>
      )}
      <div className="stats">
        <div className="card stat">
          <span className="stat-label">Average rating</span>
          <span className="stat-value">{data.rating ? data.rating.toFixed(1) : "–"}</span>
          {data.rating > 0 && <Stars rating={data.rating} />}
        </div>
        <Link className="card stat" href="/reviews?status=approved">
          <span className="stat-label">Published</span>
          <span className="stat-value">{counts.published}</span>
        </Link>
        <Link className="card stat" href="/reviews?status=submitted">
          <span className="stat-label">Pending</span>
          <span className="stat-value">{counts.pending}</span>
        </Link>
        <Link className="card stat" href="/reviews?status=rejected">
          <span className="stat-label">Hidden</span>
          <span className="stat-value">{counts.hidden}</span>
        </Link>
        <div className="card stat">
          <span className="stat-label">New this month</span>
          <span className="stat-value">{counts.thisMonth}</span>
        </div>
      </div>
      <div className="split">
        <div className="card">
          <div className="card-head">
            <h2>Newest reviews</h2>
            <Link className="linklike small" href="/reviews?status=all">
              See all
            </Link>
          </div>
          <div className="tbl-wrap" style={{ marginTop: 8 }}>
            <table className="tbl">
              <tbody>
                {data.newest.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="review-cell">
                        <Stars rating={r.rating} />
                        <Link className="title" href={`/reviews?status=all&review=${r.id}`} style={{ textDecoration: "none" }}>
                          {r.title || "Untitled"}
                        </Link>
                        <span className="excerpt">{r.body}</span>
                      </div>
                    </td>
                    <td>
                      <div className="product-cell">
                        <Thumb src={r.product?.image} />
                        <span>
                          {r.product?.name ?? "Deleted product"}
                          <br />
                          <span className="muted small" style={{ whiteSpace: "nowrap" }}>
                            {r.name || "A shopper"} · {formatDate(r.date_created)}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="actions">
                      <StatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="grid">
          <div className="card">
            <div className="card-head">
              <h2>By stars</h2>
            </div>
            <div className="card-body stack" style={{ gap: 8 }}>
              {data.stars
                .slice()
                .reverse()
                .map((s) => (
                  <div key={s.stars} className="bar" title={`${s.published} published, ${s.hidden} hidden`}>
                    <span>{s.stars} ★</span>
                    <span className="track">
                      <span className="fill" style={{ width: `${counts.published ? Math.round((s.published / counts.published) * 100) : 0}%` }} />
                    </span>
                    <span className="muted" style={{ textAlign: "right" }}>
                      {s.published}
                    </span>
                  </div>
                ))}
              {counts.hidden > 0 && (
                <p className="muted small" style={{ marginTop: 4 }}>
                  Hidden by stars: {data.stars.map((s) => `${s.stars}★ ${s.hidden}`).join(" · ")}. Reviews may only be hidden for a listed reason, never for
                  their rating.
                </p>
              )}
            </div>
          </div>
          {data.googleFeed && (
            <div className="card">
              <div className="card-head">
                <h2>Stars on Google</h2>
              </div>
              <div className="card-body stack" style={{ gap: 8 }}>
                <p className="muted small">
                  To show your stars and reviews in Google Shopping, add this address to Google Merchant Center as your product reviews feed.
                  {data.googleFeed.includes(".swell.store/") && " If your store has its own domain, use it instead of the swell.store address."}
                </p>
                <code className="small" style={{ userSelect: "all", wordBreak: "break-all" }}>
                  {data.googleFeed}
                </code>
              </div>
            </div>
          )}
          {data.googleFeed && (
            <div className="card">
              <div className="card-head">
                <h2>Reviews page</h2>
              </div>
              <div className="card-body stack" style={{ gap: 8 }}>
                <p className="muted small">Your store&apos;s rating and newest reviews on one page of your storefront, in any Wave theme. Add it to your menu in the storefront editor.</p>
                <a className="small" href={data.googleFeed.replace(/\/\.swell\/apps\/.*$/, "/reviews")} target="_blank" rel="noopener noreferrer">
                  {data.googleFeed.replace(/\/\.swell\/apps\/.*$/, "/reviews")}
                </a>
              </div>
            </div>
          )}
          {data.summaries && <AiSummaries data={data.summaries} />}
          <div className="card">
            <div className="card-head">
              <h2>Lowest-rated products</h2>
            </div>
            <div className="card-body stack" style={{ gap: 10 }}>
              {!data.lowest.length && <p className="muted">No rated products yet.</p>}
              {data.lowest.map((p) => (
                <Link key={p.id} href={`/reviews?status=all&product=${p.id}`} className="row spread" style={{ textDecoration: "none", flexWrap: "nowrap" }}>
                  <span className="product-cell">
                    <Thumb src={p.image} />
                    {p.name}
                  </span>
                  <span className="row" style={{ flexWrap: "nowrap", gap: 4 }}>
                    <Stars rating={p.rating} /> <span className="muted small">{p.count}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
