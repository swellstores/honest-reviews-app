"use client";

import { useEffect, useState, type ReactNode } from "react";
import { configure } from "@swell/swell-ui";
import {
  SwellBadge,
  SwellButton,
  SwellPopover,
  SwellRadio,
  SwellRadioOption,
  SwellStatus,
  SwellText,
} from "@swell/swell-ui/react";
import type { AdminReview } from "@/lib/admin";
import { REJECT_REASONS, STATUS_LABELS, type RejectReason } from "@/lib/labels";

// The dashboard passes app pages no theme, so follow the system's light or dark mode
configure({ theme: "system" });

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/app-api/admin${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Something went wrong. Please try again.");
  return data as T;
}

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/reviews", label: "Reviews" },
  { href: "/import", label: "Import & export" },
  { href: "/requests", label: "Review requests" },
];

export function Shell({ title, current, actions, children }: { title: string; current: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <main className="page">
      <nav className="nav" aria-label="Honest Reviews">
        {NAV.map((n) => (
          <a key={n.href} href={n.href} aria-current={n.href === current ? "page" : undefined}>
            {n.label}
          </a>
        ))}
      </nav>
      <div className="page-head">
        <SwellText type="title" level={1}>
          {title}
        </SwellText>
        {actions && <div className="row">{actions}</div>}
      </div>
      {children}
    </main>
  );
}

export function Stars({ rating }: { rating: number }) {
  const full = Math.round(rating);
  return (
    <span className="stars" role="img" aria-label={`Rated ${Math.round(rating * 10) / 10} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= full ? "" : "off"} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

export function StatusBadge({ status }: { status: AdminReview["status"] }) {
  const type = status === "approved" ? "success" : status === "submitted" ? "warning" : undefined;
  return (
    <SwellBadge type={type} size="small">
      {STATUS_LABELS[status] ?? status}
    </SwellBadge>
  );
}

export function formatDate(iso?: string | null) {
  if (!iso) return "";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(iso));
}

export function Notice({ message, type, onDone }: { message: string; type?: "danger" | "success"; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 5000);
    return () => clearTimeout(t);
  }, [message, onDone]);
  return (
    <div className="toast" role="status" aria-live="polite">
      <SwellStatus type={type} appearance="filled">
        {message}
      </SwellStatus>
    </div>
  );
}

// "Hide": the reason is required and comes from the fixed list. A review is never hidden for its rating.
export function HideButton({ onHide, size = "small", label = "Hide" }: { onHide: (reason: RejectReason) => Promise<void> | void; size?: "small" | "medium"; label?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<RejectReason | "">("");
  const [busy, setBusy] = useState(false);
  return (
    <SwellPopover open={open} onToggle={(e) => setOpen((e.currentTarget as unknown as { open: boolean }).open)} aria-label="Hide review">
      <SwellButton slot="trigger" variant="secondary" appearance="outline" size={size}>
        {label}
      </SwellButton>
      <div className="stack" style={{ padding: 12, maxWidth: 320 }}>
        <SwellRadio label="Why hide it?" value={reason} onChange={(e) => setReason(e.currentTarget.value as RejectReason)}>
          {(Object.keys(REJECT_REASONS) as RejectReason[]).map((r) => (
            <SwellRadioOption key={r} value={r}>
              {REJECT_REASONS[r]}
            </SwellRadioOption>
          ))}
        </SwellRadio>
        <p className="small muted">Never hide a review for its rating. The reviewer is told the reason.</p>
        <div className="row">
          <SwellButton
            size="small"
            disabled={!reason || busy}
            loading={busy}
            onClick={async () => {
              if (!reason) return;
              setBusy(true);
              try {
                await onHide(reason);
                setOpen(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            Hide review
          </SwellButton>
          <SwellButton size="small" appearance="plain" onClick={() => setOpen(false)}>
            Cancel
          </SwellButton>
        </div>
      </div>
    </SwellPopover>
  );
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="row" role="navigation" aria-label="Pages">
      <SwellButton size="small" appearance="outline" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </SwellButton>
      <span className="muted">
        Page {page} of {pages}
      </span>
      <SwellButton size="small" appearance="outline" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </SwellButton>
    </div>
  );
}

export function useQueryState() {
  const [params, setParams] = useState(() => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search));
  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (!("page" in changes)) next.delete("page");
    window.history.replaceState(null, "", `${window.location.pathname}${next.size ? `?${next}` : ""}`);
    setParams(next);
  };
  return [params, update] as const;
}
