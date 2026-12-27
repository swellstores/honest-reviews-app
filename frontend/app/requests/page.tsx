import { NotConnected, plural } from "@/components/admin/bits";
import AskBuyers from "@/components/admin/requests";
import When from "@/components/admin/when";
import { requestsOverview, type RequestsOverview } from "@/lib/admin";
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
        <p className="secondary">
          <span className="strong">Review requests are on.</span> Each buyer gets one email{" "}
          {data.days > 0 ? `${plural(data.days, "day")} after their order is fulfilled` : "as soon as their order is fulfilled"}
          {data.reminder ? `, and one reminder ${plural(data.reminderDays, "day")} later for the products they haven’t reviewed` : ""}, unless they unsubscribed.
          Reviews written from them are marked “Verified buyer”.
        </p>
      ) : (
        <div className="notice warn">
          <p>
            <span className="strong">Review requests are off.</span> Turn them on in this app&apos;s settings to email buyers after their orders are fulfilled.
            Most reviews come from these emails.
          </p>
        </div>
      )}
      <div className="stats">
        <div className="stat">
          <span className="stat-label">Scheduled</span>
          <span className="stat-value">{data.counts.scheduled.toLocaleString("en-US")}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Sent</span>
          <span className="stat-value">{data.counts.sent.toLocaleString("en-US")}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Not sent</span>
          <span className="stat-value">{data.counts.skipped.toLocaleString("en-US")}</span>
        </div>
      </div>
      <AskBuyers enabled={data.enabled} />
      <div className="card">
        <div className="card-head lined">
          <h2>Latest requests</h2>
        </div>
        {!data.requests.length ? (
          <div className="empty">
            <h3>No review requests yet</h3>
            <p>They appear here when orders are fulfilled.</p>
          </div>
        ) : (
          <table className="tbl plain">
            <thead>
              <tr>
                <th style={{ width: "10%" }}>Order</th>
                <th style={{ width: "22%" }}>Buyer</th>
                <th>Products</th>
                <th style={{ width: 104 }}>Status</th>
                <th style={{ width: "18%" }}>Email</th>
                <th style={{ width: "18%" }}>Reminder</th>
              </tr>
            </thead>
            <tbody>
              {data.requests.map((r) => (
                <tr key={r.id}>
                  <td className="nowrap">{r.order.number ? `#${r.order.number}` : `…${r.order.id.slice(-6)}`}</td>
                  <td>
                    <div className="clip">{r.name || "A buyer"}</div>
                    {r.email && (
                      <div className="clip muted small" title={r.email}>
                        {r.email}
                      </div>
                    )}
                  </td>
                  <td>
                    {r.items.map((item, i) => (
                      <div key={i}>
                        {item.name}
                        {item.reviewed && <span className="muted"> · reviewed</span>}
                      </div>
                    ))}
                  </td>
                  <td>
                    <span className={`badge ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span>
                  </td>
                  <td className="secondary" data-label="Email">
                    {r.status === "sent" ? (
                      <When iso={r.date_sent} />
                    ) : r.status === "scheduled" ? (
                      <>
                        For <When iso={r.date_scheduled} />
                      </>
                    ) : (
                      r.skipped_reason
                    )}
                  </td>
                  <td className="secondary" data-label="Reminder">
                    <Reminder reminder={r.reminder} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Reminder({ reminder }: { reminder: RequestsOverview["requests"][number]["reminder"] }) {
  if (!reminder) return null;
  if (reminder.status === "sent")
    return (
      <>
        Sent <When iso={reminder.date_sent} />
      </>
    );
  if (reminder.status === "scheduled")
    return (
      <>
        For <When iso={reminder.date_scheduled} />
      </>
    );
  return <>Not sent{reminder.skipped_reason ? `: ${reminder.skipped_reason}` : ""}</>;
}
