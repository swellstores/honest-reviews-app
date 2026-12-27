"use client";

import Link from "next/link";
import type { AdminReview } from "@/lib/admin";
import { REJECT_REASONS, type RejectReason } from "@/lib/labels";
import { plural, Stars, StatusBadge, Verified } from "./bits";
import When from "./when";

// A list's first column: the review's stars, title and text. Its link covers the whole row. On a narrow page, where the
// other columns have no room, it also says what they hold; `status` when the list has a status column.
export default function ReviewCell({ review: r, href, date, status, onOpen }: { review: AdminReview; href: string; date?: string | null; status?: boolean; onOpen?: () => void }) {
  const name = r.name || "A shopper";
  const last = name.lastIndexOf(" ") + 1;
  return (
    <div className="review-cell">
      <div className="clip">
        <Stars rating={r.rating} />
        <Link
          className="title"
          href={href}
          prefetch={false}
          tabIndex={0}
          onClick={(e) => {
            if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onOpen();
          }}
        >
          {r.title || "Untitled"}
        </Link>
      </div>
      <div className="clip secondary">
        {(r.featured || !!r.photos?.length) && <span className="muted">{[r.featured && "Featured", r.photos?.length && plural(r.photos.length, "photo")].filter(Boolean).join(" · ")} · </span>}
        {r.body}
      </div>
      <div className="muted small narrow">
        {status && (
          <span className="phone">
            <StatusBadge status={r.status} />{" "}
          </span>
        )}
        <When iso={date} ago /> · {name.slice(0, last)}
        {/* The check stays with the name's last word */}
        <span className="nowrap">
          {name.slice(last)} {r.verified_buyer && <Verified />}
        </span>{" "}
        · {r.product?.name ?? "Deleted product"}
        {r.status === "rejected" && r.rejected_reason && ` · ${REJECT_REASONS[r.rejected_reason as RejectReason] ?? r.rejected_reason}`}
      </div>
    </div>
  );
}
