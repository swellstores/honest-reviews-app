import type { Status } from "@/lib/labels";
import { STATUS_LABELS } from "@/lib/labels";

// Small display pieces with no behavior, used by server and client components alike.

// To the nearest half star, like the storefront: 4.3 shows four and a half
export function Stars({ rating }: { rating: number }) {
  const shown = Math.round(rating * 2) / 2;
  return (
    <span className="stars" role="img" aria-label={`Rated ${Math.round(rating * 10) / 10} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= shown ? undefined : i - 0.5 === shown ? "half" : "off"} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

const TONE: Record<Status, string> = { approved: "ok", submitted: "warn", rejected: "" };

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${TONE[status] ?? ""}`}>{STATUS_LABELS[status] ?? status}</span>;
}

// Dates are formatted in UTC with a fixed locale, so the server's HTML and the browser's agree
const DAY = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function formatDate(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : DAY.format(date);
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

export function Thumb({ src }: { src?: string | null }) {
  return src ? <img className="thumb" src={src} alt="" loading="lazy" /> : <span className="thumb" aria-hidden="true" />;
}

export function NotConnected() {
  return (
    <div className="card empty">
      <h3>Open Honest Reviews from your Swell dashboard</h3>
      <p className="muted">This page shows your store&apos;s reviews, so it only works for a signed-in store user. Go to Products › Reviews.</p>
    </div>
  );
}
