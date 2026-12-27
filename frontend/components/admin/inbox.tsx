"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { AdminReview } from "@/lib/admin";
import { REJECT_REASONS, type RejectReason } from "@/lib/labels";
import { NoReviews, plural, ProductCell, StatusBadge, Verified } from "./bits";
import { K } from "./kit";
import { useRowFocus } from "./panel";
import ReviewCell from "./review-cell";
import ReviewPanel from "./review-panel";
import { api, useToast } from "./shell";
import When from "./when";

interface List {
  reviews: AdminReview[];
  count: number;
  page: number;
  pages: number;
}

const STATUSES = [
  { value: "submitted", label: "Pending" },
  { value: "approved", label: "Published" },
  { value: "rejected", label: "Hidden" },
  { value: "all", label: "All" },
] as const;

const label = (status: string) => STATUSES.find((s) => s.value === status)!.label;

const FLAGS = [
  { key: "verified", label: "Verified buyers" },
  { key: "photos", label: "With photos" },
  { key: "featured", label: "Featured" },
  { key: "imported", label: "Imported" },
  { key: "waiting", label: "Waiting 7+ days" },
];

const EMPTY: Record<string, string> = {
  submitted: "Nothing is waiting for approval",
  approved: "No published reviews yet",
  rejected: "No hidden reviews",
  all: "No reviews yet",
};

// All reviews. The filters live in the page address, and the server sends the matching list; a row opens the review
// in a panel over the list.
export default function Inbox({
  list,
  counts,
  status,
  product,
}: {
  list: List;
  counts: Record<string, number>;
  status: string;
  product: { id: string; name: string } | null;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [busy, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState(params.get("search") || "");
  const [open, setOpen] = useState<{ id: string; hiding?: boolean } | null>(() => (params.get("review") ? { id: params.get("review")! } : null));
  const { card, place, refocus } = useRowFocus(list);
  // The review (or "bulk") whose change is on its way, so a second click doesn't send it twice
  const [pending, setPending] = useState<string | null>(null);

  const go = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    next.set("status", status);
    next.delete("review");
    if (!("page" in changes)) next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    setSelected(new Set());
    startTransition(() => router.replace(`/reviews?${next}`, { scroll: false }));
  };
  const refresh = () => startTransition(() => router.refresh());

  // The search waits for typing to pause, then applies to the filters as they are by then
  const goNow = useRef(go);
  goNow.current = go;
  const searched = params.get("search") || "";
  useEffect(() => {
    if (search === searched) return;
    const timer = setTimeout(() => goNow.current({ search }), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  // When the address changes the search (a tab, Clear filters), the box follows
  useEffect(() => setSearch(searched), [searched]);

  const openPanel = (id: string, hiding?: boolean) => {
    place.current = rows.findIndex((r) => r.id === id);
    setOpen({ id, hiding });
  };
  // By the time a review is deleted, another one can be open
  const openNow = useRef(open);
  openNow.current = open;
  const closePanel = () => {
    // Opened by its address, the review's row has the focus next
    place.current ??= rows.findIndex((r) => r.id === open?.id);
    setOpen(null);
    setTimeout(refocus);
    if (params.get("review")) {
      const next = new URLSearchParams(params.toString());
      next.delete("review");
      window.history.replaceState(null, "", `/reviews?${next}`);
    }
  };

  const one = async (id: string, body: Record<string, unknown>, done: string) => {
    if (pending) return;
    setPending(id);
    place.current = rows.findIndex((r) => r.id === id);
    try {
      await api(`/reviews/${id}`, body);
      toast(done);
      refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setPending(null);
    }
  };
  const bulk = async (body: Record<string, unknown>, done: string) => {
    if (pending) return;
    setPending("bulk");
    place.current = 0;
    try {
      const res = await api<{ done: number; failed: number }>("/reviews", { ids: chosen.map((r) => r.id), ...body });
      toast(`${plural(res.done, "review")} ${done}${res.failed ? `; ${res.failed} couldn't be changed` : ""}.`, res.failed ? "danger" : undefined);
      setSelected(new Set());
      refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setPending(null);
    }
  };

  const rows = list.reviews;
  const chosen = rows.filter((r) => selected.has(r.id));
  const flagsOn = FLAGS.filter((f) => params.get(f.key) === "1").length;
  const account = params.get("account");
  const filtered = Boolean(searched || params.get("stars") || flagsOn || product || account);
  const first = (list.page - 1) * 25 + 1;
  const NO_FILTERS = { search: null, stars: null, product: null, account: null, ...Object.fromEntries(FLAGS.map((f) => [f.key, null])) };

  if (!counts.all && !filtered) return <NoReviews />;

  return (
    <>
      <div className="card" ref={card} tabIndex={-1}>
        <div className="toolbar">
          <div className="views">
            <K as="swell-radio" appearance="segmented" aria-label="Status" value={status} on={{ change: (e) => go({ status: e.currentTarget.value }) }}>
              {STATUSES.map((s) => (
                <K as="swell-radio-option" key={s.value} value={s.value} data-on={s.value === status}>
                  {s.label} <span className="muted">{(counts[s.value] ?? 0).toLocaleString("en-US")}</span>
                </K>
              ))}
            </K>
          </div>
          <div className="search">
            <K as="swell-input" type="search" placeholder="Search reviews, names and emails" aria-label="Search reviews" value={search} on={{ input: (e) => setSearch(e.currentTarget.value) }} />
          </div>
          <div className="pick" style={{ width: 124 }}>
            <K as="swell-select" aria-label="Stars" value={params.get("stars") || "any"} on={{ change: (e) => go({ stars: e.currentTarget.value === "any" ? null : e.currentTarget.value }) }}>
              <K as="swell-select-option" value="any">
                Any stars
              </K>
              {[5, 4, 3, 2, 1].map((s) => (
                <K as="swell-select-option" key={s} value={String(s)}>
                  {s} {s === 1 ? "star" : "stars"}
                </K>
              ))}
            </K>
          </div>
          <K as="swell-popover" aria-label="Filters">
            <K as="swell-button" slot="trigger" variant="secondary">
              Filters{flagsOn ? ` · ${flagsOn}` : ""}
            </K>
            <div className="filters">
              {FLAGS.map((f) => (
                <K as="swell-checkbox" key={f.key} label={f.label} checked={params.get(f.key) === "1"} on={{ change: (e) => go({ [f.key]: e.currentTarget.checked ? "1" : null }) }} />
              ))}
            </div>
          </K>
          <span className="grow" />
          <div className="pick" style={{ width: 150 }}>
            <K as="swell-select" aria-label="Sort" value={params.get("sort") || "newest"} on={{ change: (e) => go({ sort: e.currentTarget.value === "newest" ? null : e.currentTarget.value }) }}>
              <K as="swell-select-option" value="newest">Newest first</K>
              <K as="swell-select-option" value="oldest">Oldest first</K>
              <K as="swell-select-option" value="lowest">Lowest rated</K>
              <K as="swell-select-option" value="highest">Highest rated</K>
              <K as="swell-select-option" value="helpful">Most helpful</K>
            </K>
          </div>
        </div>

        {(product || account) && (
          <div className="toolbar">
            <span className="muted">Showing only</span>
            {product && (
              <K as="swell-chip" on={{ remove: () => go({ product: null }) }}>
                {product.name}
              </K>
            )}
            {account && <K as="swell-chip" on={{ remove: () => go({ account: null }) }}>{rows[0]?.name || "One customer"}</K>}
          </div>
        )}

        {!rows.length ? (
          <div className="empty">
            <h2>{filtered ? "No reviews match" : EMPTY[status]}</h2>
            {filtered && <p>{status === "all" ? "Try other words or fewer filters." : `Only ${label(status).toLowerCase()} reviews are searched.`}</p>}
            <div className="row">
              {filtered && (
                <button type="button" className="btn" onClick={() => go(NO_FILTERS)}>
                  Clear filters
                </button>
              )}
              {status !== "all" && (
                <button type="button" className="btn" onClick={() => go({ status: "all" })}>
                  {filtered ? "Search all reviews" : "Show all reviews"}
                </button>
              )}
            </div>
          </div>
        ) : (
          <table className={`tbl${busy ? " busy" : ""}`} aria-busy={busy}>
            <thead>
              <tr>
                <th className="check">
                  <K
                    as="swell-checkbox"
                    aria-label="Select all"
                    checked={chosen.length === rows.length}
                    on={{ change: (e) => setSelected(e.currentTarget.checked ? new Set(rows.map((r) => r.id)) : new Set()) }}
                  />
                </th>
                <th>Review</th>
                <th className="wide" style={{ width: "17%" }}>
                  Product
                </th>
                <th className="wide" style={{ width: "15%" }}>
                  Reviewer
                </th>
                <th className="wide" style={{ width: 100 }}>
                  Date
                </th>
                {status === "all" && (
                  <th className="status" style={{ width: 104 }}>
                    Status
                  </th>
                )}
                {status === "rejected" && (
                  <th className="wide" style={{ width: "17%" }}>
                    Reason
                  </th>
                )}
                <th className="actions" style={{ width: status === "all" || status === "submitted" ? 148 : 88 }}>
                  <span className="sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const date = r.source === "import" && r.date_published ? r.date_published : r.date_created;
                return (
                  <tr key={r.id} className={selected.has(r.id) ? "selected" : undefined}>
                    <td className="check">
                      <K
                        as="swell-checkbox"
                        aria-label={`Select the review by ${r.name || "a shopper"}`}
                        checked={selected.has(r.id)}
                        on={{
                          change: (e) => {
                            const next = new Set(selected);
                            if (e.currentTarget.checked) next.add(r.id);
                            else next.delete(r.id);
                            setSelected(next);
                          },
                        }}
                      />
                    </td>
                    <td>
                      <ReviewCell review={r} href={`/reviews?status=${status}&review=${r.id}`} date={date} status={status === "all"} onOpen={() => openPanel(r.id)} />
                    </td>
                    <td className="wide">
                      <ProductCell product={r.product} />
                    </td>
                    <td className="wide">
                      <div className="clip">
                        {r.name || "A shopper"} {r.verified_buyer && <Verified />}
                      </div>
                      {r.email && (
                        <div className="clip muted small" title={r.email}>
                          {r.email}
                        </div>
                      )}
                    </td>
                    <td className="wide muted">
                      <When iso={date} ago />
                    </td>
                    {status === "all" && (
                      <td className="status">
                        <StatusBadge status={r.status} />
                      </td>
                    )}
                    {status === "rejected" && <td className="wide muted small">{REJECT_REASONS[r.rejected_reason as RejectReason] ?? r.rejected_reason}</td>}
                    <td className="actions">
                      {r.status !== "approved" && (
                        <K as="swell-button" size="small" variant="secondary" loading={pending === r.id} onClick={() => one(r.id, { action: "publish" }, "Review published.")}>
                          Publish
                        </K>
                      )}
                      {r.status !== "rejected" && (
                        <K as="swell-button" size="small" variant="secondary" appearance="plain" onClick={() => openPanel(r.id, true)}>
                          Hide…
                        </K>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <div className="tbl-foot">
          <span>{list.count ? `${first}–${first + rows.length - 1} of ${plural(list.count, "review")}` : "0 reviews"}</span>
          <span className="row">
            <a className="linklike" href="/app-api/admin/export">
              Export all as CSV
            </a>
            {list.pages > 1 && (
              <>
                <K as="swell-button" size="small" variant="secondary" disabled={list.page <= 1} onClick={() => go({ page: String(list.page - 1) })}>
                  Previous
                </K>
                <K as="swell-button" size="small" variant="secondary" disabled={list.page >= list.pages} onClick={() => go({ page: String(list.page + 1) })}>
                  Next
                </K>
              </>
            )}
          </span>
        </div>
      </div>

      {chosen.length > 0 && (
        <div className="bulk" role="toolbar" aria-label="Selected reviews">
          <span className="bulk-count">
            {chosen.length} <span>selected</span>
          </span>
          {chosen.some((r) => r.status !== "approved") && (
            <K as="swell-button" size="small" variant="secondary" loading={pending === "bulk"} onClick={() => bulk({ action: "publish" }, "published")}>
              Publish
            </K>
          )}
          <div style={{ width: 132 }}>
            <K
              as="swell-select"
              size="small"
              aria-label="Hide for a reason"
              placeholder="Hide as…"
              value=""
              on={{
                change: (e) => {
                  const reason = e.currentTarget.value as RejectReason;
                  if (reason) bulk({ action: "hide", reason }, "hidden");
                },
              }}
            >
              {(Object.keys(REJECT_REASONS) as RejectReason[]).map((key) => (
                <K as="swell-select-option" key={key} value={key}>
                  {REJECT_REASONS[key]}
                </K>
              ))}
            </K>
          </div>
          {chosen.some((r) => r.status === "approved") && (
            <K as="swell-button" size="small" variant="secondary" onClick={() => bulk({ action: "feature", value: true }, "featured")}>
              Feature
            </K>
          )}
          <K
            as="swell-button"
            size="small"
            variant="secondary"
            appearance="plain"
            onClick={() => {
              setSelected(new Set());
              card.current!.focus();
            }}
          >
            Clear
          </K>
        </div>
      )}

      {open && (
        <ReviewPanel
          key={open.id + (open.hiding ? "h" : "")}
          id={open.id}
          seed={rows.find((r) => r.id === open.id)}
          startHiding={open.hiding}
          onClose={closePanel}
          onDeleted={() => openNow.current?.id === open.id && closePanel()}
          onChanged={refresh}
          onFilter={(changes) => {
            setOpen(null);
            go(changes);
          }}
        />
      )}
    </>
  );
}
