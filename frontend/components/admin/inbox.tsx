"use client";

import { useCallback, useEffect, useState } from "react";
import {
  SwellButton,
  SwellCheckbox,
  SwellChip,
  SwellInput,
  SwellSelect,
  SwellSelectOption,
  SwellSkeleton,
  SwellStatus,
  SwellTab,
  SwellTabs,
} from "@swell/swell-ui/react";
import type { AdminReview } from "@/lib/admin";
import type { RejectReason } from "@/lib/labels";
import { api, formatDate, HideButton, Notice, Pager, Shell, Stars, StatusBadge, useQueryState } from "./shared";

interface List {
  reviews: AdminReview[];
  count: number;
  page: number;
  pages: number;
}

const TABS = [
  { value: "submitted", label: "Pending" },
  { value: "approved", label: "Published" },
  { value: "rejected", label: "Hidden" },
  { value: "all", label: "All" },
];

const FLAGS = [
  { key: "verified", label: "Verified buyers" },
  { key: "photos", label: "With photos" },
  { key: "featured", label: "Featured" },
  { key: "imported", label: "Imported" },
  { key: "waiting", label: "Waiting 7+ days" },
];

export default function InboxPage() {
  const [params, update] = useQueryState();
  const [data, setData] = useState<List | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<{ message: string; type?: "danger" | "success" } | null>(null);
  const [search, setSearch] = useState(params.get("search") || "");
  // Pending by default; "all" (or an empty status from a link) shows every status
  const status = params.has("status") ? params.get("status") || "all" : params.has("product") || params.has("account") ? "all" : "submitted";

  const load = useCallback(() => {
    const q = new URLSearchParams(params);
    if (status !== "all") q.set("status", status);
    else q.delete("status");
    setError("");
    return api<List>(`/reviews?${q}`).then(
      (d) => {
        setData(d);
        setSelected(new Set());
      },
      (e) => setError(e.message),
    );
  }, [params, status]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== (params.get("search") || "")) update({ search });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const bulk = async (body: Record<string, unknown>, done: string) => {
    try {
      const res = await api<{ done: number; failed: number }>("/reviews", { ids: [...selected], ...body });
      setNotice({ message: `${res.done} ${done}${res.failed ? `, ${res.failed} couldn't be changed` : ""}.`, type: res.failed ? "danger" : "success" });
      await load();
    } catch (e) {
      setNotice({ message: (e as Error).message, type: "danger" });
    }
  };
  const one = async (id: string, body: Record<string, unknown>, done: string) => {
    try {
      await api(`/reviews/${id}`, body);
      setNotice({ message: done, type: "success" });
      await load();
    } catch (e) {
      setNotice({ message: (e as Error).message, type: "danger" });
    }
  };

  const all = data?.reviews ?? [];
  const allSelected = all.length > 0 && all.every((r) => selected.has(r.id));

  return (
    <Shell
      title="Reviews"
      current="/reviews"
      actions={
        <SwellButton href="/app-api/admin/export" variant="secondary" appearance="outline" size="small">
          Export CSV
        </SwellButton>
      }
    >
      <SwellTabs value={status} aria-label="Review status" onChange={(e) => update({ status: e.currentTarget.value, product: params.get("product"), account: params.get("account") })}>
        {TABS.map((t) => (
          <SwellTab key={t.label} value={t.value} label={t.label} />
        ))}
      </SwellTabs>

      <div className="row">
        <div style={{ flex: "1 1 260px" }}>
          <SwellInput type="search" placeholder="Search titles, text, names and emails" aria-label="Search reviews" value={search} onInput={(e) => setSearch(e.currentTarget.value)} />
        </div>
        <div style={{ width: 150 }}>
          <SwellSelect aria-label="Stars" value={params.get("stars") || ""} onChange={(e) => update({ stars: e.currentTarget.value })}>
            <SwellSelectOption value="">Any stars</SwellSelectOption>
            {[5, 4, 3, 2, 1].map((s) => (
              <SwellSelectOption key={s} value={String(s)}>
                {s} {s === 1 ? "star" : "stars"}
              </SwellSelectOption>
            ))}
          </SwellSelect>
        </div>
        <div style={{ width: 160 }}>
          <SwellSelect aria-label="Sort" value={params.get("sort") || "newest"} onChange={(e) => update({ sort: e.currentTarget.value })}>
            <SwellSelectOption value="newest">Newest</SwellSelectOption>
            <SwellSelectOption value="oldest">Oldest</SwellSelectOption>
            <SwellSelectOption value="lowest">Lowest rated</SwellSelectOption>
            <SwellSelectOption value="highest">Highest rated</SwellSelectOption>
            <SwellSelectOption value="helpful">Most helpful</SwellSelectOption>
          </SwellSelect>
        </div>
      </div>
      <div className="row">
        {FLAGS.map((f) => (
          <SwellButton key={f.key} size="small" variant="secondary" appearance={params.get(f.key) === "1" ? "filled" : "outline"} aria-pressed={params.get(f.key) === "1"} onClick={() => update({ [f.key]: params.get(f.key) === "1" ? null : "1" })}>
            {f.label}
          </SwellButton>
        ))}
        {params.get("product") && <SwellChip onRemove={() => update({ product: null })}>{all[0]?.product?.name ? `Product: ${all[0].product.name}` : "One product"}</SwellChip>}
        {params.get("account") && <SwellChip onRemove={() => update({ account: null })}>One customer</SwellChip>}
      </div>

      {error && <SwellStatus type="danger">{error}</SwellStatus>}
      {!data && !error && <SwellSkeleton appearance="card" size="large" />}

      {data && (
        <>
          {selected.size > 0 && (
            <div className="row">
              <strong>{selected.size} selected</strong>
              <SwellButton size="small" onClick={() => bulk({ action: "publish" }, "published")}>
                Publish
              </SwellButton>
              <HideButton onHide={(reason: RejectReason) => bulk({ action: "hide", reason }, "hidden")} />
              <SwellButton size="small" variant="secondary" appearance="outline" onClick={() => bulk({ action: "feature", value: true }, "featured")}>
                Feature
              </SwellButton>
            </div>
          )}
          {!all.length ? (
            <p className="muted">{status === "submitted" ? "Nothing waiting for approval." : "No reviews match."}</p>
          ) : (
            <table className="list">
              <thead>
                <tr>
                  <th style={{ width: 32 }}>
                    <SwellCheckbox
                      aria-label="Select all"
                      checked={allSelected}
                      onChange={(e) => setSelected(e.currentTarget.checked ? new Set(all.map((r) => r.id)) : new Set())}
                    />
                  </th>
                  <th>Review</th>
                  <th>Product</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {all.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <SwellCheckbox
                        aria-label={`Select review by ${r.name}`}
                        checked={selected.has(r.id)}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.currentTarget.checked) next.add(r.id);
                          else next.delete(r.id);
                          setSelected(next);
                        }}
                      />
                    </td>
                    <td>
                      <div className="row">
                        <Stars rating={r.rating} />
                        {r.verified_buyer && <span className="small muted">✓ Verified</span>}
                        {r.photos?.length ? <span className="small muted">📷 {r.photos.length}</span> : null}
                        {r.featured && <span className="small muted">★ Featured</span>}
                      </div>
                      <a href={`/reviews/${r.id}`}>
                        <strong>{r.title || "Untitled"}</strong>
                      </a>
                      <div className="clip">{r.body}</div>
                      <div className="small muted">
                        {r.name || "A shopper"}
                        {r.email ? ` · ${r.email}` : ""} · {formatDate(r.date_created)}
                        {r.source === "import" ? " · Imported" : r.source === "request" ? " · From a review request" : ""}
                      </div>
                    </td>
                    <td>
                      {r.product ? <a href={`/reviews?product=${r.product.id}&status=`}>{r.product.name}</a> : <span className="muted">Deleted product</span>}
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      <div className="row" style={{ justifyContent: "flex-end" }}>
                        {r.status !== "approved" && (
                          <SwellButton size="small" onClick={() => one(r.id, { action: "publish" }, "Review published.")}>
                            Publish
                          </SwellButton>
                        )}
                        {r.status !== "rejected" && <HideButton onHide={(reason) => one(r.id, { action: "hide", reason }, "Review hidden.")} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="row spread">
            <span className="muted">
              {data.count} {data.count === 1 ? "review" : "reviews"}
            </span>
            <Pager page={data.page} pages={data.pages} onPage={(p) => update({ page: String(p) })} />
          </div>
        </>
      )}
      {notice && <Notice {...notice} onDone={() => setNotice(null)} />}
    </Shell>
  );
}
