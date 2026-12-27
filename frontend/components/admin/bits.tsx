import Link from "next/link";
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

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

const ICONS = {
  alert: "M8 1.8 14.8 13.6H1.2L8 1.8Zm0 4.4v3.4m0 1.9v.1",
  check: "m3 8.6 3.2 3.2L13 4.6",
  close: "m4 4 8 8m0-8-8 8",
};

export function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg className={`icon ${className ?? ""}`} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Thumb({ src }: { src?: string | null }) {
  return src ? <img className="thumb" src={src} alt="" loading="lazy" /> : <span className="thumb" aria-hidden="true" />;
}

// A list's product column
export function ProductCell({ product }: { product: { name: string; image?: string | null } | null }) {
  return (
    <div className="product-cell">
      <Thumb src={product?.image} />
      <span className={product ? "clip" : "clip muted"}>{product?.name ?? "Deleted product"}</span>
    </div>
  );
}

// A reviewer whose order was found
export function Verified() {
  return (
    <span title="Verified buyer">
      <Icon name="check" className="success verified" />
      <span className="sr">Verified buyer</span>
    </span>
  );
}

// The store has no reviews at all
export function NoReviews() {
  return (
    <div className="card empty">
      <h2>No reviews yet</h2>
      <p>Add the Product reviews block to your product pages in your storefront editor, so shoppers can write reviews. Coming from another app? Bring your reviews with you.</p>
      <div className="row">
        <Link className="btn" href="/requests">
          Ask buyers for reviews
        </Link>
        <Link className="btn primary" href="/import">
          Import reviews
        </Link>
      </div>
    </div>
  );
}

export function NotConnected() {
  return (
    <div className="card empty">
      <h2>Open Honest Reviews from your Swell dashboard</h2>
      <p>This page shows your store&apos;s reviews, so it only works for a signed-in store user. Go to Products › Reviews.</p>
    </div>
  );
}
