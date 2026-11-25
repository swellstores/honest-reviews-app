"use client";

import { useEffect, useState } from "react";
import { SwellButton, SwellCard, SwellSkeleton, SwellStatus, SwellSwitch, SwellText, SwellTextarea } from "@swell/swell-ui/react";
import type { AdminReview } from "@/lib/admin";
import { REJECT_REASONS, type RejectReason } from "@/lib/labels";
import { api, formatDate, HideButton, Notice, Shell, Stars, StatusBadge } from "./shared";

interface Detail {
  review: AdminReview;
  users: Record<string, string>;
}

const ACTIONS: Record<string, string> = {
  submitted: "Submitted",
  published: "Published",
  hidden: "Hidden",
  featured: "Featured",
  unfeatured: "No longer featured",
  marked_employee: "Marked as written by an employee",
  unmarked_employee: "No longer marked as employee",
  replied: "Store replied",
  reply_edited: "Store reply edited",
  reply_removed: "Store reply removed",
  photo_hidden: "Photo hidden",
  photo_shown: "Photo shown",
  imported: "Imported",
  anonymized: "Anonymized for a privacy request",
  deleted: "Deleted",
};

export default function DetailPage({ id }: { id?: string }) {
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<{ message: string; type?: "danger" | "success" } | null>(null);

  useEffect(() => {
    if (!id) return;
    api<Detail>(`/reviews/${id}`).then(
      (d) => {
        setData(d);
        setReply(d.review.reply?.body || "");
      },
      (e) => setError(e.message),
    );
  }, [id]);

  const act = async (body: Record<string, unknown>, done: string, key = String(body.action)) => {
    setBusy(key);
    try {
      const res = await api<{ review: AdminReview }>(`/reviews/${id}`, body);
      const fresh = await api<Detail>(`/reviews/${id}`);
      setData(fresh);
      setReply(res.review.reply?.body || "");
      setNotice({ message: done, type: "success" });
      if (body.action === "delete") window.location.href = "/reviews";
    } catch (e) {
      setNotice({ message: (e as Error).message, type: "danger" });
    } finally {
      setBusy("");
    }
  };

  const r = data?.review;
  return (
    <Shell title="Review" current="/reviews" actions={<SwellButton href="/reviews" appearance="plain" size="small">All reviews</SwellButton>}>
      {error && <SwellStatus type="danger">{error}</SwellStatus>}
      {!data && !error && <SwellSkeleton appearance="card" size="large" />}
      {r && (
        <div className="two">
          <div className="stack">
            <SwellCard>
              <div className="stack" style={{ padding: 16 }}>
                <div className="row spread">
                  <Stars rating={r.rating} />
                  <StatusBadge status={r.status} />
                </div>
                {r.status === "rejected" && r.rejected_reason && (
                  <SwellStatus>Hidden: {REJECT_REASONS[r.rejected_reason as RejectReason]}</SwellStatus>
                )}
                <SwellText type="heading" level={2}>
                  {r.title || "Untitled"}
                </SwellText>
                <p className="pre">{r.body}</p>
                <p className="small muted">
                  {r.name || "A shopper"} · {formatDate(r.date_published || r.date_created)}
                  {r.verified_buyer ? " · Verified buyer" : ""}
                  {r.employee ? " · Store employee" : ""} · {r.helpful_count || 0} found it helpful
                </p>
                {!!r.photos?.length && (
                  <div className="thumbs">
                    {r.photos.map((p, i) => (
                      <div key={i} className="stack" style={{ gap: 4 }}>
                        <div className={`thumb${p.hidden ? " hidden" : ""}`}>
                          {p.file?.url && <img src={p.file.url} alt={`Photo ${i + 1}${p.hidden ? " (hidden)" : ""}`} />}
                        </div>
                        <SwellButton
                          size="xsmall"
                          appearance="plain"
                          loading={busy === `photo${i}`}
                          onClick={() => act({ action: "photo", index: i, hidden: !p.hidden }, p.hidden ? "Photo shown." : "Photo hidden.", `photo${i}`)}
                        >
                          {p.hidden ? "Show" : "Hide photo"}
                        </SwellButton>
                      </div>
                    ))}
                  </div>
                )}
                <div className="row">
                  {r.status !== "approved" && (
                    <SwellButton loading={busy === "publish"} onClick={() => act({ action: "publish" }, "Review published.")}>
                      Publish
                    </SwellButton>
                  )}
                  {r.status !== "rejected" && (
                    <HideButton size="medium" onHide={(reason) => act({ action: "hide", reason }, "Review hidden. The reviewer is told why.")} />
                  )}
                </div>
              </div>
            </SwellCard>
            <SwellCard>
              <div className="stack" style={{ padding: 16 }}>
                <SwellText type="heading" level={2}>
                  Store reply
                </SwellText>
                <SwellTextarea
                  label="Shown under the review as “Store reply”"
                  value={reply}
                  rows={4}
                  maxlength={5000}
                  onInput={(e) => setReply(e.currentTarget.value)}
                />
                <div className="row">
                  <SwellButton size="small" loading={busy === "reply"} disabled={reply.trim() === (r.reply?.body || "")} onClick={() => act({ action: "reply", body: reply }, reply.trim() ? "Reply saved." : "Reply removed.")}>
                    {r.reply?.body ? "Save reply" : "Post reply"}
                  </SwellButton>
                  {r.reply?.body && <span className="small muted">Posted {formatDate(r.reply.date)}</span>}
                </div>
              </div>
            </SwellCard>
          </div>
          <div className="stack">
            <SwellCard>
              <div className="stack" style={{ padding: 16 }}>
                <SwellText type="heading" level={3}>
                  Details
                </SwellText>
                <p>
                  <span className="muted">Product</span>
                  <br />
                  {r.product ? <a href={`/reviews?product=${r.product.id}&status=`}>{r.product.name}</a> : "Deleted product"}
                </p>
                <p>
                  <span className="muted">Reviewer</span>
                  <br />
                  {r.email || "No email"}
                  {r.account_id && (
                    <>
                      <br />
                      <a href={`/reviews?account=${r.account_id}&status=`}>Their other reviews</a>
                    </>
                  )}
                </p>
                {r.order_id && (
                  <p>
                    <span className="muted">Order</span>
                    <br />
                    Verified against order {r.order_id.slice(-6)}
                  </p>
                )}
                <p>
                  <span className="muted">Source</span>
                  <br />
                  {r.source === "import" ? "Imported" : r.source === "request" ? "Review request email" : "Written on the store"}
                </p>
                <SwellSwitch
                  label="Featured"
                  hint="Shown first in the Featured reviews block"
                  checked={Boolean(r.featured)}
                  disabled={r.status !== "approved"}
                  onChange={(e) => act({ action: "feature", value: e.currentTarget.checked }, e.currentTarget.checked ? "Review featured." : "No longer featured.")}
                />
                <SwellSwitch
                  label="Written by an employee or someone connected to the store"
                  hint="Shoppers see “Store employee” on the review"
                  checked={Boolean(r.employee)}
                  onChange={(e) => act({ action: "employee", value: e.currentTarget.checked }, "Saved.")}
                />
              </div>
            </SwellCard>
            <SwellCard>
              <div className="stack" style={{ padding: 16 }}>
                <SwellText type="heading" level={3}>
                  History
                </SwellText>
                <ul className="timeline small">
                  {(r.history || []).map((h, i) => (
                    <li key={i}>
                      {ACTIONS[h.action] || h.action}
                      {h.reason ? `: ${REJECT_REASONS[h.reason as RejectReason] || h.reason}` : ""}
                      <span className="muted">
                        {" "}
                        · {h.user_id ? data!.users[h.user_id] || "A store user" : "Shopper"} · {formatDate(h.date)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </SwellCard>
            <SwellButton
              variant="danger"
              appearance="plain"
              size="small"
              loading={busy === "delete"}
              onClick={() => {
                if (window.confirm("Delete this review? It's removed from your store and your lists, and kept only in its history.")) act({ action: "delete" }, "Review deleted.");
              }}
            >
              Delete review
            </SwellButton>
          </div>
        </div>
      )}
      {notice && <Notice {...notice} onDone={() => setNotice(null)} />}
    </Shell>
  );
}
