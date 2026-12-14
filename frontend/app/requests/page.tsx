import { formatDate, NotConnected } from "@/components/admin/bits";
import AskBuyers from "@/components/admin/requests";
import { requestsOverview } from "@/lib/admin";
import { pageAdmin } from "@/lib/page";

const STATUS = { sent: ["Sent", "ok"], scheduled: ["Scheduled", "warn"], skipped: ["Not sent", ""] } as const;

// Review requests: whether they're on, what was sent, and a way to ask recent buyers now
export default async function RequestsPage() {
  const admin = await pageAdmin();
  if (!admin) return <NotConnected />;
  const data = await requestsOverview(admin.backend, admin.context);
  return (
    <div className="grid">
      {data.enabled ? (
        <div className="notice ok">
          <span>
            <span className="strong">Review requests are on.</span> Each buyer gets one email{" "}
            {data.days > 0 ? `${data.days} ${data.days === 1 ? "day" : "days"} after their order is fulfilled` : "as soon as their order is fulfilled"}
            {data.reminder
              ? `, and one reminder ${data.reminderDays} ${data.reminderDays === 1 ? "day" : "days"} later for the products they haven’t reviewed`
              : ""}
            , unless they unsubscribed. Reviews written from them are marked “Verified buyer”.
          </span>
        </div>
      ) : (
        <div className="notice warn">
          <span>
            <span className="strong">Review requests are off.</span> Turn them on in this app&apos;s settings to email buyers after their orders are fulfilled.
            Most reviews come from these emails.
          </span>
        </div>
      )}
      <div className="stats">
        <div className="card stat">
          <span className="stat-label">Scheduled</span>
          <span className="stat-value">{data.counts.scheduled}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Sent</span>
          <span className="stat-value">{data.counts.sent}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Not sent</span>
          <span className="stat-value">{data.counts.skipped}</span>
        </div>
      </div>
      <AskBuyers enabled={data.enabled} />
      <div className="card">
        <div className="card-head">
          <h2>Latest requests</h2>
        </div>
        {!data.requests.length ? (
          <div className="empty">
            <h3>No review requests yet</h3>
            <p className="muted">They appear here when orders are fulfilled.</p>
          </div>
        ) : (
          <div className="tbl-wrap" style={{ marginTop: 8 }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Buyer</th>
                  <th>Products</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.requests.map((r) => (
                  <tr key={r.id}>
                    <td className="nowrap">{r.order.number ? `#${r.order.number}` : `…${r.order.id.slice(-6)}`}</td>
                    <td>
                      {r.name || "A buyer"}
                      <br />
                      <span className="muted small">
                        {r.email}
                      </span>
                    </td>
                    <td>
                      {r.items.map((item, i) => (
                        <div key={i}>
                          {item.name}
                          {item.reviewed && <span className="muted small"> · reviewed</span>}
                        </div>
                      ))}
                    </td>
                    <td>
                      <span className={`badge ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span>
                      <div className="muted small" style={{ marginTop: 2 }}>
                        {r.status === "sent" ? formatDate(r.date_sent) : r.status === "scheduled" ? `For ${formatDate(r.date_scheduled)}` : r.skipped_reason}
                      </div>
                      {r.reminder && (
                        <div className="muted small" style={{ marginTop: 2 }}>
                          {r.reminder.status === "sent"
                            ? `Reminder sent ${formatDate(r.reminder.date_sent)}`
                            : r.reminder.status === "scheduled"
                              ? `Reminder for ${formatDate(r.reminder.date_scheduled)}`
                              : `No reminder: ${r.reminder.skipped_reason || "not sent"}`}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
