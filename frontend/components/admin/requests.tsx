"use client";

import { useEffect, useState } from "react";
import { SwellBadge, SwellButton, SwellCard, SwellInput, SwellSkeleton, SwellStatus, SwellText } from "@swell/swell-ui/react";
import { api, formatDate, Notice, Shell } from "./shared";

interface Requests {
  enabled: boolean;
  days: number;
  counts: { scheduled: number; sent: number; skipped: number };
  requests: {
    id: string;
    order: { id: string; number?: string };
    name: string;
    email: string;
    items: { name: string; reviewed: boolean }[];
    status: "scheduled" | "sent" | "skipped";
    skipped_reason: string | null;
    date_scheduled: string | null;
    date_sent: string | null;
  }[];
}

export default function RequestsPage() {
  const [data, setData] = useState<Requests | null>(null);
  const [error, setError] = useState("");
  const [days, setDays] = useState("30");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; type?: "danger" | "success" } | null>(null);
  const load = () => api<Requests>("/requests").then(setData, (e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const backfill = async () => {
    setBusy(true);
    try {
      const res = await api<{ queued: number }>("/requests", { days: Number(days) });
      setNotice({ message: res.queued ? `${res.queued} review ${res.queued === 1 ? "request" : "requests"} scheduled.` : "Every fulfilled order in that time already has a request.", type: "success" });
      await load();
    } catch (e) {
      setNotice({ message: (e as Error).message, type: "danger" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Review requests" current="/requests">
      {error && <SwellStatus type="danger">{error}</SwellStatus>}
      {!data && !error && <SwellSkeleton appearance="card" size="large" />}
      {data && (
        <>
          {!data.enabled ? (
            <SwellStatus type="warning">Review requests are off. Turn them on in this app&apos;s settings to email buyers after their orders are fulfilled.</SwellStatus>
          ) : (
            <SwellStatus type="success">
              On: every buyer gets one email {data.days} {data.days === 1 ? "day" : "days"} after their order is fulfilled, unless they unsubscribed.
            </SwellStatus>
          )}
          <div className="cards">
            <SwellCard><div className="stack" style={{ padding: 16, gap: 4 }}><span className="muted small">Scheduled</span><span className="big">{data.counts.scheduled}</span></div></SwellCard>
            <SwellCard><div className="stack" style={{ padding: 16, gap: 4 }}><span className="muted small">Sent</span><span className="big">{data.counts.sent}</span></div></SwellCard>
            <SwellCard><div className="stack" style={{ padding: 16, gap: 4 }}><span className="muted small">Not sent</span><span className="big">{data.counts.skipped}</span></div></SwellCard>
          </div>
          <SwellCard>
            <div className="stack" style={{ padding: 16 }}>
              <SwellText type="heading" level={2}>
                Ask recent buyers
              </SwellText>
              <p className="muted">New to Honest Reviews? Send requests now for orders fulfilled recently. Each order gets one request, ever.</p>
              <div className="row">
                <div style={{ width: 200 }}>
                  <SwellInput type="number" label="Orders fulfilled in the last (days)" min="1" max="90" value={days} onInput={(e) => setDays(e.currentTarget.value)} />
                </div>
                <SwellButton loading={busy} disabled={busy || !data.enabled} onClick={backfill}>
                  Send requests
                </SwellButton>
              </div>
            </div>
          </SwellCard>
          <table className="list">
            <thead>
              <tr>
                <th>Order</th>
                <th>Buyer</th>
                <th>Products</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {!data.requests.length && (
                <tr>
                  <td colSpan={4} className="muted">
                    No review requests yet.
                  </td>
                </tr>
              )}
              {data.requests.map((r) => (
                <tr key={r.id}>
                  <td>{r.order.number ? `#${r.order.number}` : r.order.id.slice(-6)}</td>
                  <td>
                    {r.name}
                    <div className="small muted">{r.email}</div>
                  </td>
                  <td className="small">
                    {r.items.map((i, n) => (
                      <div key={n}>
                        {i.name} {i.reviewed && <span className="muted">· reviewed</span>}
                      </div>
                    ))}
                  </td>
                  <td>
                    <SwellBadge size="small" type={r.status === "sent" ? "success" : r.status === "skipped" ? undefined : "warning"}>
                      {r.status === "sent" ? "Sent" : r.status === "skipped" ? "Not sent" : "Scheduled"}
                    </SwellBadge>
                    <div className="small muted">
                      {r.status === "sent" ? formatDate(r.date_sent) : r.status === "scheduled" ? `For ${formatDate(r.date_scheduled)}` : r.skipped_reason}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {notice && <Notice {...notice} onDone={() => setNotice(null)} />}
    </Shell>
  );
}
