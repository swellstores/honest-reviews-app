"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { AdminReview } from "@/lib/admin";
import { REJECT_REASONS, type RejectReason } from "@/lib/labels";
import { formatDate, Stars, StatusBadge } from "./bits";
import { K } from "./kit";
import { api, useToast } from "./shell";

interface Detail {
  review: AdminReview;
  users: Record<string, string>;
  answers?: { question: string; answer: string }[];
}

const HISTORY: Record<string, string> = {
  submitted: "Submitted",
  published: "Published",
  hidden: "Hidden",
  featured: "Featured",
  unfeatured: "No longer featured",
  marked_employee: "Marked as an employee's review",
  unmarked_employee: "No longer marked as an employee's",
  replied: "Store replied",
  reply_edited: "Store reply edited",
  reply_removed: "Store reply removed",
  photo_hidden: "Photo hidden",
  photo_shown: "Photo shown",
  imported: "Imported",
  anonymized: "Anonymized for a privacy request",
  deleted: "Deleted",
};

const SOURCE = { import: "Imported", request: "Review request email", form: "Written on the store" } as const;

// One review, in a panel over the list: read it, publish or hide it, reply, feature it. `seed` is the list's row, shown
// at once while the rest (its history) loads.
export default function ReviewPanel({
  id,
  seed,
  startHiding,
  onClose,
  onChanged,
  onFilter,
}: {
  id: string;
  seed?: AdminReview;
  startHiding?: boolean;
  onClose: () => void;
  onChanged: () => void;
  onFilter: (changes: Record<string, string>) => void;
}) {
  const toast = useToast();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [reply, setReply] = useState(seed?.reply?.body || "");
  const [hiding, setHiding] = useState(Boolean(startHiding));
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  const load = useCallback(
    () =>
      api<Detail>(`/reviews/${id}`).then(
        (d) => {
          setDetail(d);
          setReply(d.review.reply?.body || "");
          setError("");
        },
        (e) => setError((e as Error).message),
      ),
    [id],
  );

  useEffect(() => {
    load();
  }, [load]);

  // Focus starts on the close button and goes back to where it was (the row) when the panel closes
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  const act = async (body: Record<string, unknown>, done: string, key = String(body.action)) => {
    setBusy(key);
    try {
      await api(`/reviews/${id}`, body);
      toast(done);
      onChanged();
      if (body.action === "delete") return onClose();
      setHiding(false);
      setReason("");
      await load();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy("");
    }
  };

  const r = detail?.review ?? seed;
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Review">
        <div className="drawer-head">
          <div className="row">
            {r && <Stars rating={r.rating} />}
            {r && <StatusBadge status={r.status} />}
            {r?.featured && <span className="badge">Featured</span>}
            {r?.verified_buyer && <span className="badge ok">Verified buyer</span>}
          </div>
          <button ref={closeRef} type="button" className="x" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="drawer-body">
          {error && <div className="notice danger">{error}</div>}
          {!r && !error && (
            <>
              <span className="sk" style={{ width: "60%", height: 18 }} />
              <span className="sk" style={{ height: 72 }} />
            </>
          )}
          {r && (
            <>
              <div className="stack" style={{ gap: 8 }}>
                <h2>{r.title || "Untitled"}</h2>
                <p className="pre">{r.body}</p>
                {r.status === "rejected" && r.rejected_reason && (
                  <p className="muted small">Hidden: {REJECT_REASONS[r.rejected_reason as RejectReason] ?? r.rejected_reason}</p>
                )}
              </div>
              {!!r.photos?.length && (
                <div className="photos">
                  {r.photos.map((p, i) => (
                    <div key={i} className={`photo${p.hidden ? " hidden" : ""}`}>
                      {p.file?.url && <img src={p.file.url} alt={`Photo ${i + 1}${p.hidden ? " (hidden)" : ""}`} />}
                      <button
                        type="button"
                        className="linklike small"
                        disabled={busy === `photo${i}`}
                        onClick={() => act({ action: "photo", index: i, hidden: !p.hidden }, p.hidden ? "Photo shown." : "Photo hidden.", `photo${i}`)}
                      >
                        {p.hidden ? "Show" : "Hide photo"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <dl className="facts">
                <dt>Product</dt>
                <dd>
                  {r.product ? (
                    <button type="button" className="linklike" onClick={() => onFilter({ product: r.product!.id, status: "all" })}>
                      {r.product.name}
                    </button>
                  ) : (
                    "Deleted product"
                  )}
                </dd>
                <dt>Reviewer</dt>
                <dd>
                  {r.name || "A shopper"}
                  {r.email && (
                    <span className="muted">
                      {" · "}
                      {r.email}
                    </span>
                  )}
                  {r.account_id && (
                    <>
                      {" · "}
                      <button type="button" className="linklike" onClick={() => onFilter({ account: r.account_id!, status: "all" })}>
                        Their reviews
                      </button>
                    </>
                  )}
                </dd>
                <dt>Verified</dt>
                <dd>{r.verified_buyer ? (r.order_id ? `Yes, matched to order …${r.order_id.slice(-6)}` : "Yes") : "No order matched"}</dd>
                <dt>Source</dt>
                <dd>{SOURCE[r.source ?? "form"]}</dd>
                <dt>Submitted</dt>
                <dd>{formatDate(r.date_created)}</dd>
                {r.status === "approved" && r.date_published && (
                  <>
                    <dt>Published</dt>
                    <dd>{formatDate(r.date_published)}</dd>
                  </>
                )}
                <dt>Helpful</dt>
                <dd>{r.helpful_count || 0}</dd>
                {detail?.answers?.map((a) => (
                  <Fragment key={a.question}>
                    <dt>{a.question}</dt>
                    <dd>{a.answer}</dd>
                  </Fragment>
                ))}
              </dl>

              <div className="stack" style={{ gap: 8 }}>
                <K
                  as="swell-textarea"
                  label="Store reply"
                  hint="Shown under the review, marked “Store reply”."
                  rows={4}
                  maxlength={5000}
                  value={reply}
                  on={{ input: (e) => setReply(e.currentTarget.value) }}
                />
                <div className="row">
                  <K
                    as="swell-button"
                    variant="secondary"
                    size="small"
                    loading={busy === "reply"}
                    disabled={reply.trim() === (r.reply?.body || "")}
                    onClick={() => act({ action: "reply", body: reply }, reply.trim() ? "Reply saved." : "Reply removed.")}
                  >
                    {r.reply?.body ? "Save reply" : "Post reply"}
                  </K>
                  {r.reply?.body && <span className="muted small">Posted {formatDate(r.reply.date)}</span>}
                </div>
              </div>

              <div className="stack">
                <K
                  as="swell-switch"
                  label="Featured"
                  hint="Shown first in the Featured reviews block"
                  checked={Boolean(r.featured)}
                  disabled={r.status !== "approved"}
                  on={{ change: (e) => act({ action: "feature", value: e.currentTarget.checked }, e.currentTarget.checked ? "Review featured." : "No longer featured.") }}
                />
                <K
                  as="swell-switch"
                  label="Written by an employee or someone connected to the store"
                  hint="Shoppers see “Store employee” on the review"
                  checked={Boolean(r.employee)}
                  on={{ change: (e) => act({ action: "employee", value: e.currentTarget.checked }, "Saved.") }}
                />
              </div>

              <div>
                <p className="section-label">History</p>
                {!detail ? (
                  <span className="sk" style={{ height: 36 }} />
                ) : (
                  <ul className="timeline small">
                    {!detail.review.history?.length && (
                      <li>
                        <span>Submitted</span>
                        <span className="muted">{formatDate(detail.review.date_created)}</span>
                      </li>
                    )}
                    {(detail.review.history || []).map((h, i) => (
                      <li key={i}>
                        <span>
                          {HISTORY[h.action] || h.action}
                          {h.reason ? `: ${REJECT_REASONS[h.reason as RejectReason] || h.reason}` : ""}
                        </span>
                        <span className="muted">
                          {h.user_id ? detail.users[h.user_id] || "A store user" : "Shopper"} · {formatDate(h.date)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
        {r && (
          <div className="drawer-foot">
            {hiding ? (
              <>
                <div style={{ flex: "1 1 220px" }}>
                  <K as="swell-select" aria-label="Why hide it?" placeholder="Why hide it?" value={reason} on={{ change: (e) => setReason(e.currentTarget.value) }}>
                    {(Object.keys(REJECT_REASONS) as RejectReason[]).map((key) => (
                      <K as="swell-select-option" key={key} value={key}>
                        {REJECT_REASONS[key]}
                      </K>
                    ))}
                  </K>
                </div>
                <K as="swell-button" disabled={!reason} loading={busy === "hide"} onClick={() => reason && act({ action: "hide", reason }, "Review hidden.")}>
                  Hide review
                </K>
                <K as="swell-button" variant="secondary" appearance="plain" onClick={() => setHiding(false)}>
                  Cancel
                </K>
                <p className="muted small" style={{ flexBasis: "100%" }}>
                  Never hide a review for its rating. The reviewer is told the reason if their email is confirmed.
                </p>
              </>
            ) : deleting ? (
              <>
                <span className="grow">Delete this review? It leaves your store and your lists.</span>
                <K as="swell-button" variant="destructive" loading={busy === "delete"} onClick={() => act({ action: "delete" }, "Review deleted.")}>
                  Delete
                </K>
                <K as="swell-button" variant="secondary" appearance="plain" onClick={() => setDeleting(false)}>
                  Cancel
                </K>
              </>
            ) : (
              <>
                {r.status !== "approved" && (
                  <K as="swell-button" loading={busy === "publish"} onClick={() => act({ action: "publish" }, "Review published.")}>
                    Publish
                  </K>
                )}
                {r.status !== "rejected" && (
                  <K as="swell-button" variant="secondary" onClick={() => setHiding(true)}>
                    Hide…
                  </K>
                )}
                <span className="grow" />
                <K as="swell-button" variant="destructive" appearance="plain" onClick={() => setDeleting(true)}>
                  Delete
                </K>
              </>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
