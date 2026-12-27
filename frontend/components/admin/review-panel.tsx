"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { AdminReview } from "@/lib/admin";
import { REJECT_REASONS, type RejectReason } from "@/lib/labels";
import { Stars, StatusBadge } from "./bits";
import { K } from "./kit";
import Panel, { drafts } from "./panel";
import { api, useToast } from "./shell";
import When from "./when";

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
  const [reply, setReply] = useState(drafts.get(id) ?? (seed?.reply?.body || ""));
  // The reply the store has, to keep words typed since then when the review is read again
  const saved = useRef(seed?.reply?.body || "");
  const [asking, setAsking] = useState<"hide" | "delete" | null>(startHiding ? "hide" : null);
  const [reason, setReason] = useState("");
  const foot = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    setError("");
    return api<Detail>(`/reviews/${id}`).then(
      (d) => {
        setDetail(d);
        const before = saved.current;
        saved.current = d.review.reply?.body || "";
        setReply((typed) => (typed.trim() === before ? saved.current : typed));
      },
      (e) => setError((e as Error).message),
    );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Opened to hide the review, the panel starts at the reason
  useEffect(() => {
    if (startHiding) foot.current?.querySelector<HTMLElement>("[data-focus]")?.focus();
  }, [startHiding]);

  const act = async (body: Record<string, unknown>, done: string, key = String(body.action), undo?: () => void) => {
    setBusy(key);
    try {
      await api(`/reviews/${id}`, body);
      // A saved reply is no draft anymore, unless more was typed meanwhile
      if (drafts.get(id) === body.body) drafts.delete(id);
      toast(done);
      onChanged();
      if (body.action === "delete") return onClose();
      setAsking(null);
      setReason("");
      await load();
    } catch (e) {
      undo?.();
      toast((e as Error).message, "danger");
    } finally {
      setBusy("");
    }
  };

  // A switch flips when it is pressed, and back when the change isn't saved
  const flip = (action: string, field: { checked: boolean }, on: string, off: string) => {
    const value = field.checked;
    act({ action, value }, value ? on : off, action, () => (field.checked = !value));
  };

  const r = detail?.review ?? seed;
  const gone = error === "Unknown review";
  const history = [...(detail?.review.history ?? [])].reverse();
  return (
    <Panel
      title={r ? r.title || "Untitled review" : "Review"}
      onClose={onClose}
      foot={
        r && (
          <div className="panel-actions" ref={foot}>
            {asking === "hide" ? (
              <Fragment key="hide">
                <div className="ask">
                  <K
                    as="swell-select"
                    data-focus
                    label="Why hide it?"
                    placeholder="Choose a reason"
                    hint="Never hide a review for its rating. The reviewer is told the reason if their email is confirmed."
                    value={reason}
                    on={{ change: (e) => setReason(e.currentTarget.value) }}
                  >
                    {(Object.keys(REJECT_REASONS) as RejectReason[]).map((key) => (
                      <K as="swell-select-option" key={key} value={key}>
                        {REJECT_REASONS[key]}
                      </K>
                    ))}
                  </K>
                </div>
                <span className="grow" />
                <K as="swell-button" variant="secondary" onClick={() => setAsking(null)}>
                  Cancel
                </K>
                <K as="swell-button" disabled={!reason} loading={busy === "hide"} onClick={() => reason && act({ action: "hide", reason }, "Review hidden.")}>
                  Hide review
                </K>
              </Fragment>
            ) : asking === "delete" ? (
              <Fragment key="delete">
                <p className="ask">Delete this review? It leaves your store and your lists.</p>
                <span className="grow" />
                <K as="swell-button" data-focus variant="secondary" onClick={() => setAsking(null)}>
                  Cancel
                </K>
                <K as="swell-button" variant="destructive" loading={busy === "delete"} onClick={() => act({ action: "delete" }, "Review deleted.")}>
                  Delete review
                </K>
              </Fragment>
            ) : (
              <>
                <K as="swell-button" variant="destructive" appearance="plain" onClick={() => setAsking("delete")}>
                  Delete…
                </K>
                <span className="grow" />
                {r.status !== "rejected" && (
                  <K as="swell-button" data-focus variant="secondary" onClick={() => setAsking("hide")}>
                    Hide…
                  </K>
                )}
                {r.status !== "approved" && (
                  <K as="swell-button" data-focus loading={busy === "publish"} onClick={() => act({ action: "publish" }, "Review published.")}>
                    Publish
                  </K>
                )}
              </>
            )}
          </div>
        )
      }
    >
      {error && (
        <div className="notice danger" role="alert">
          <p className="grow">{gone ? "This review was deleted." : error}</p>
          {!gone && (
            <button type="button" className="btn sm" onClick={load}>
              Try again
            </button>
          )}
        </div>
      )}
      {!r && !error && (
        <div className="stack" aria-busy="true" aria-label="Loading">
          <span className="sk" style={{ width: "40%", height: 18 }} />
          <span className="sk" style={{ height: 72 }} />
          <span className="sk" style={{ height: 140 }} />
        </div>
      )}
      {r && (
        <>
          <div className="stack">
            <div className="row">
              <Stars rating={r.rating} />
              <StatusBadge status={r.status} />
              {r.featured && <span className="badge">Featured</span>}
              {r.verified_buyer && <span className="badge ok">Verified buyer</span>}
            </div>
            {r.status === "rejected" && r.rejected_reason && <p className="muted">Hidden: {REJECT_REASONS[r.rejected_reason as RejectReason] ?? r.rejected_reason}</p>}
            <p className="pre">{r.body}</p>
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
                      {p.hidden ? "Show photo" : "Hide photo"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <dl className="facts">
            <dt>Product</dt>
            <dd>
              {r.product ? (
                <button type="button" className="linklike" title="Show this product’s reviews" onClick={() => onFilter({ product: r.product!.id, status: "all" })}>
                  {r.product.name}
                </button>
              ) : (
                "Deleted product"
              )}
            </dd>
            <dt>Reviewer</dt>
            <dd>
              {r.name || "A shopper"}
              {r.account_id && (
                <>
                  {" · "}
                  <button type="button" className="linklike" onClick={() => onFilter({ account: r.account_id!, status: "all" })}>
                    Their reviews
                  </button>
                </>
              )}
            </dd>
            {r.email && (
              <>
                <dt>Email</dt>
                <dd>{r.email}</dd>
              </>
            )}
            <dt>Verified</dt>
            <dd>{r.verified_buyer ? (r.order_id ? `Yes, matched to order …${r.order_id.slice(-6)}` : "Yes") : "No order matched"}</dd>
            <dt>Source</dt>
            <dd>{SOURCE[r.source ?? "form"]}</dd>
            <dt>Submitted</dt>
            <dd>
              <When iso={r.date_created} />
            </dd>
            {r.status === "approved" && r.date_published && (
              <>
                <dt>Published</dt>
                <dd>
                  <When iso={r.date_published} />
                </dd>
              </>
            )}
            <dt>Helpful votes</dt>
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
              on={{
                input: (e) => {
                  drafts.set(id, e.currentTarget.value);
                  setReply(e.currentTarget.value);
                },
              }}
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
                {!r.reply?.body ? "Post reply" : reply.trim() ? "Save reply" : "Remove reply"}
              </K>
              {r.reply?.body && (
                <span className="muted small">
                  Posted <When iso={r.reply.date} />
                </span>
              )}
            </div>
          </div>

          <div className="stack">
            <K
              as="swell-switch"
              label="Featured"
              hint={r.status === "approved" ? "Shown first in the Featured reviews block" : "Publish the review first. Featured reviews show first in the Featured reviews block."}
              checked={Boolean(r.featured)}
              disabled={r.status !== "approved"}
              on={{ change: (e) => flip("feature", e.currentTarget, "Review featured.", "No longer featured.") }}
            />
            <K
              as="swell-switch"
              label="Written by an employee or someone connected to the store"
              hint="Shoppers see “Store employee” on the review"
              checked={Boolean(r.employee)}
              on={{ change: (e) => flip("employee", e.currentTarget, "Saved.", "Saved.") }}
            />
          </div>

          <div>
            <h3>History</h3>
            {!detail ? (
              <span className="sk" style={{ height: 36 }} />
            ) : (
              <ul className="history">
                {history.map((h, i) => (
                  <li key={i}>
                    <span>
                      {HISTORY[h.action] || h.action}
                      {h.reason ? `: ${REJECT_REASONS[h.reason as RejectReason] || h.reason}` : ""}
                    </span>
                    <span className="muted small">
                      {h.user_id ? detail.users[h.user_id] || "A store user" : "Shopper"} · <When iso={h.date} />
                    </span>
                  </li>
                ))}
                {!history.length && (
                  <li>
                    <span>Submitted</span>
                    <span className="muted small">
                      <When iso={r.date_created} />
                    </span>
                  </li>
                )}
              </ul>
            )}
          </div>
        </>
      )}
    </Panel>
  );
}
