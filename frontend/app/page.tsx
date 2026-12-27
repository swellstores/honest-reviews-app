import Link from "next/link";
import AiSummaries from "@/components/admin/ai-summaries";
import { NoReviews, NotConnected, plural, ProductCell, Stars, StatusBadge } from "@/components/admin/bits";
import ReviewCell from "@/components/admin/review-cell";
import When from "@/components/admin/when";
import { overview } from "@/lib/admin";
import { pageAdmin } from "@/lib/page";

// Overview: what needs attention first, then how reviews are doing. Rendered on the server with its data.
export default async function OverviewPage() {
  const admin = await pageAdmin();
  if (!admin) return <NotConnected />;
  const data = await overview(admin.backend, admin.context);
  const { counts } = data;
  const total = counts.published + counts.pending + counts.hidden;

  if (!total) return <NoReviews />;

  // The storefront's own address, from the Google feed's
  const store = data.googleFeed?.replace(/\/\.swell\/apps\/.*$/, "");
  return (
    <div className="grid">
      {counts.pending > 0 && (
        <div className="notice warn">
          <p className="grow">
            <span className="strong">{plural(counts.pending, "review")}</span> {counts.pending === 1 ? "is" : "are"} waiting for your approval
            {counts.waiting > 0 && `, ${counts.waiting.toLocaleString("en-US")} for more than 7 days. Reviews left waiting can look like hiding negative feedback`}.
          </p>
          <Link className="btn sm" href="/reviews?status=submitted">
            See pending reviews
          </Link>
        </div>
      )}
      <div className="stats">
        <div className="stat">
          <span className="stat-label">Average rating</span>
          <span className="stat-value">
            {data.rating ? data.rating.toFixed(1) : "–"} {data.rating > 0 && <Stars rating={data.rating} />}
          </span>
        </div>
        <Link className="stat" href="/reviews?status=approved">
          <span className="stat-label">Published</span>
          <span className="stat-value">{counts.published.toLocaleString("en-US")}</span>
        </Link>
        <Link className="stat" href="/reviews?status=submitted">
          <span className="stat-label">Pending</span>
          <span className="stat-value">{counts.pending.toLocaleString("en-US")}</span>
        </Link>
        <Link className="stat" href="/reviews?status=rejected">
          <span className="stat-label">Hidden</span>
          <span className="stat-value">{counts.hidden.toLocaleString("en-US")}</span>
        </Link>
        <div className="stat">
          <span className="stat-label">New this month</span>
          <span className="stat-value">{counts.thisMonth.toLocaleString("en-US")}</span>
        </div>
      </div>
      <div className="card">
        <div className="card-head lined">
          <h2>Newest reviews</h2>
          <Link className="linklike" href="/reviews?status=all">
            See all
          </Link>
        </div>
        <table className="tbl">
          <thead>
            <tr>
              <th>Review</th>
              <th className="wide" style={{ width: "20%" }}>
                Product
              </th>
              <th className="wide" style={{ width: "16%" }}>
                Reviewer
              </th>
              <th className="wide" style={{ width: 100 }}>
                Date
              </th>
              <th className="status" style={{ width: 104 }}>
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {data.newest.map((r) => (
              <tr key={r.id}>
                <td>
                  <ReviewCell review={r} href={`/reviews?status=all&review=${r.id}`} date={r.date_created} status />
                </td>
                <td className="wide">
                  <ProductCell product={r.product} />
                </td>
                <td className="wide">
                  <div className="clip">{r.name || "A shopper"}</div>
                </td>
                <td className="wide muted">
                  <When iso={r.date_created} ago />
                </td>
                <td className="status">
                  <StatusBadge status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="halves">
        <div className="card">
          <div className="card-head">
            <h2>By stars</h2>
          </div>
          <div className="card-body">
            <ul className="bars">
              {data.stars
                .slice()
                .reverse()
                .map((s) => (
                  <li key={s.stars}>
                    <Link className="bar" href={`/reviews?status=approved&stars=${s.stars}`}>
                      <span>{plural(s.stars, "star")}</span>
                      <span className="track">
                        <span className="fill" style={{ width: `${counts.published ? Math.round((s.published / counts.published) * 100) : 0}%` }} />
                      </span>
                      <span className="bar-count">
                        {s.published.toLocaleString("en-US")}
                        <span className="sr"> published</span>
                      </span>
                      {counts.hidden > 0 && <span className="bar-count muted">{s.hidden ? `${s.hidden.toLocaleString("en-US")} hidden` : ""}</span>}
                    </Link>
                  </li>
                ))}
            </ul>
            {counts.hidden > 0 && <p className="muted small">Reviews may only be hidden for a listed reason, never for their rating.</p>}
          </div>
        </div>
        <div className="card">
          <div className="card-head">
            <h2>Lowest-rated products</h2>
          </div>
          <div className="card-body">
            {!data.lowest.length && <p className="muted">No rated products yet.</p>}
            <ul className="bars">
              {data.lowest.map((p) => (
                <li key={p.id}>
                  <Link className="lowest" href={`/reviews?status=all&product=${p.id}`}>
                    <ProductCell product={p} />
                    <Stars rating={p.rating} />
                    <span className="bar-count muted">{plural(p.count, "review")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {(data.summaries || data.googleFeed) && (
        <div className="card">
          <div className="card-head">
            <h2>On your store</h2>
          </div>
          <div className="card-body settings">
            {data.summaries && <AiSummaries data={data.summaries} />}
            {data.googleFeed && (
              <>
                <div>
                  <div>
                    <h3>Reviews page</h3>
                    <p className="muted">Your store&apos;s rating and newest reviews on one page of your storefront, in any Wave theme. Add it to your menu in the storefront editor.</p>
                  </div>
                  <a className="linklike" href={`${store}/reviews`} target="_blank" rel="noopener noreferrer">
                    {store}/reviews
                  </a>
                </div>
                <div>
                  <div>
                    <h3>Stars on Google</h3>
                    <p className="muted">
                      To show your stars and reviews in Google Shopping, add this address to Google Merchant Center as your product reviews feed.
                      {data.googleFeed.includes(".swell.store/") && " If your store has its own domain, use it instead of the swell.store address."}
                    </p>
                  </div>
                  <code>{data.googleFeed}</code>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
