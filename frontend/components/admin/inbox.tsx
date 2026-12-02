"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { AdminReview } from "@/lib/admin";
import { REJECT_REASONS, type RejectReason } from "@/lib/labels";
import { formatDate, plural, Stars, StatusBadge, Thumb } from "./bits";
import { K } from "./kit";
import ReviewPanel from "./review-panel";
import { api, useToast } from "./shell";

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

const FLAGS = [
  { key: "verified", label: "Verified buyers" },
  { key: "photos", label: "With photos" },
  { key: "featured", label: "Featured" },
  { key: "imported", label: "Imported" },
  { key: "waiting", label: "Waiting 7+ days" },
];

const EMPTY: Record<string, [string, string]> = {
  submitted: ["Nothing is waiting for approval", "New reviews that need a look appear here."],
  approved: ["No published reviews yet", "Reviews you publish, and verified buyers' reviews, appear here."],
  rejected: ["No hidden reviews", "Reviews you hide for a listed reason appear here."],
  all: ["No reviews yet", "Add the Product reviews block to your product pages, or import reviews from another app."],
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

  const closePanel = () => {
    setOpen(null);
    if (params.get("review")) {
      const next = new URLSearchParams(params.toString());
      next.delete("review");
      window.history.replaceState(null, "", `/reviews?${next}`);
    }
  };

  const one = async (id: string, body: Record<string, unknown>, done: string) => {
    if (pending) return;
    setPending(id);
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
    try {
      const res = await api<{ done: number; failed: number }>("/reviews", { ids: [...selected], ...body });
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
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const flagsOn = FLAGS.filter((f) => params.get(f.key) === "1").length;
  const filtered = Boolean(params.get("search") || params.get("stars") || flagsOn || product || params.get("account"));
  const first = (list.page - 1) * 25 + 1;

  return (
    <div className="card">
      {selected.size > 0 ? (
        <div className="toolbar" role="toolbar" aria-label="Selected reviews">
          <span className="strong">{selected.size} selected</span>
          <K as="swell-button" loading={pending === "bulk"} onClick={() => bulk({ action: "publish" }, "published")}>
            Publish
          </K>
          <div style={{ width: 180 }}>
            <K
              as="swell-select"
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
          <K as="swell-button" variant="secondary" onClick={() => bulk({ action: "feature", value: true }, "featured")}>
            Feature
          </K>
          <span className="grow" />
          <K as="swell-button" variant="secondary" appearance="plain" onClick={() => setSelected(new Set())}>
            Clear
          </K>
        </div>
      ) : (
        <div className="toolbar">
          <K as="swell-radio" appearance="segmented" aria-label="Status" value={status} on={{ change: (e) => go({ status: e.currentTarget.value }) }}>
            {STATUSES.map((s) => (
              <K as="swell-radio-option" key={s.value} value={s.value} data-on={s.value === status}>
                {s.label} <span className="muted">{counts[s.value] ?? 0}</span>
              </K>
            ))}
          </K>
          <div className="search">
            <K as="swell-input" type="search" placeholder="Search reviews, names and emails" aria-label="Search reviews" value={search} on={{ input: (e) => setSearch(e.currentTarget.value) }} />
          </div>
          <div style={{ width: 124 }}>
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
            <div className="stack" style={{ padding: 14, minWidth: 200 }}>
              {FLAGS.map((f) => (
                <K as="swell-checkbox" key={f.key} label={f.label} checked={params.get(f.key) === "1"} on={{ change: (e) => go({ [f.key]: e.currentTarget.checked ? "1" : null }) }} />
              ))}
            </div>
          </K>
          <span className="grow" />
          <div style={{ width: 150 }}>
            <K as="swell-select" aria-label="Sort" value={params.get("sort") || "newest"} on={{ change: (e) => go({ sort: e.currentTarget.value === "newest" ? null : e.currentTarget.value }) }}>
              <K as="swell-select-option" value="newest">Newest first</K>
              <K as="swell-select-option" value="oldest">Oldest first</K>
              <K as="swell-select-option" value="lowest">Lowest rated</K>
              <K as="swell-select-option" value="highest">Highest rated</K>
              <K as="swell-select-option" value="helpful">Most helpful</K>
            </K>
          </div>
        </div>
      )}

      {(product || params.get("account")) && (
        <div className="toolbar" style={{ minHeight: 0 }}>
          <span className="muted">Showing only</span>
          {product && (
            <K as="swell-chip" on={{ remove: () => go({ product: null }) }}>
              {product.name}
            </K>
          )}
          {params.get("account") && <K as="swell-chip" on={{ remove: () => go({ account: null }) }}>One customer</K>}
        </div>
      )}

      {!rows.length ? (
        <div className="empty">
          <h3>{filtered ? "No reviews match" : EMPTY[status]?.[0]}</h3>
          <p className="muted">{filtered ? "Try other filters or another status." : EMPTY[status]?.[1]}</p>
        </div>
      ) : (
        <div className={`tbl-wrap${busy ? " busy" : ""}`}>
          <table className="tbl">
            <thead>
              <tr>
                <th className="check">
                  <K as="swell-checkbox" aria-label="Select all" checked={allSelected} on={{ change: (e) => setSelected(e.currentTarget.checked ? new Set(rows.map((r) => r.id)) : new Set()) }} />
                </th>
                <th>Review</th>
                <th>Product</th>
                <th>Reviewer</th>
                <th>Date</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`clickable${selected.has(r.id) ? " selected" : ""}`} onClick={() => setOpen({ id: r.id })}>
                  <td className="check" onClick={(e) => e.stopPropagation()}>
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
                    <div className="review-cell">
                      <span className="row" style={{ gap: 6 }}>
                        <Stars rating={r.rating} />
                        {r.featured && <span className="muted small">Featured</span>}
                        {!!r.photos?.length && <span className="muted small">{plural(r.photos.length, "photo")}</span>}
                      </span>
                      <button
                        type="button"
                        className="title"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen({ id: r.id });
                        }}
                      >
                        {r.title || "Untitled"}
                      </button>
                      <span className="excerpt">{r.body}</span>
                    </div>
                  </td>
                  <td>
                    <div className="product-cell">
                      <Thumb src={r.product?.image} />
                      <span>{r.product?.name ?? <span className="muted">Deleted product</span>}</span>
                    </div>
                  </td>
                  <td>
                    {r.name || "A shopper"}
                    {r.verified_buyer && (
                      <span className="small" style={{ color: "var(--swell-dashboard-success)" }} title="Verified buyer">
                        {" "}
                        ✓
                      </span>
                    )}
                    {r.email && (
                      <>
                        <br />
                        <span className="muted small">
                          {r.email}
                        </span>
                      </>
                    )}
                  </td>
                  <td className="nowrap muted">{formatDate(r.source === "import" && r.date_published ? r.date_published : r.date_created)}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="actions" onClick={(e) => e.stopPropagation()}>
                    <span className="row" style={{ justifyContent: "flex-end", flexWrap: "nowrap", gap: 6 }}>
                      {r.status !== "approved" && (
                        <K
                          as="swell-button"
                          size="small"
                          variant={r.status === "submitted" ? undefined : "secondary"}
                          loading={pending === r.id}
                          onClick={() => one(r.id, { action: "publish" }, "Review published.")}
                        >
                          Publish
                        </K>
                      )}
                      {r.status !== "rejected" && (
                        <K as="swell-button" size="small" variant="secondary" onClick={() => setOpen({ id: r.id, hiding: true })}>
                          Hide
                        </K>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="tbl-foot">
        <span>{list.count ? `${first}–${first + rows.length - 1} of ${plural(list.count, "review")}` : "0 reviews"}</span>
        <span className="row">
          <a className="linklike" href="/app-api/admin/export">
            Export CSV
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

      {open && (
        <ReviewPanel
          key={open.id + (open.hiding ? "h" : "")}
          id={open.id}
          seed={rows.find((r) => r.id === open.id)}
          startHiding={open.hiding}
          onClose={closePanel}
          onChanged={refresh}
          onFilter={(changes) => {
            setOpen(null);
            go(changes);
          }}
        />
      )}
    </div>
  );
}
