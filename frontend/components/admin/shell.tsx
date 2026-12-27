"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NO_CONNECTION } from "@/lib/labels";
import { Icon } from "./bits";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/reviews", label: "All reviews" },
  { href: "/questions", label: "Questions" },
  { href: "/requests", label: "Requests" },
  { href: "/reports", label: "Reports" },
  { href: "/import", label: "Import & export" },
];

type Toast = { id: number; message: string; tone?: "danger"; close: () => void };
const ToastContext = createContext<(message: string, tone?: "danger") => void>(() => {});
const ToastNow = createContext<Toast | null>(null);
export const useToast = () => useContext(ToastContext);

// The short message after an action. The panel over the page shows it too (panel.tsx): a page behind an open dialog
// can't be read out. A press closes it, but not the second one of a double press on a button that it now covers.
export function ToastView() {
  const toast = useContext(ToastNow);
  const view = toast && (
    <div key={toast.id} className="toast" onClick={() => Date.now() - toast.id > 500 && toast.close()}>
      <Icon name={toast.tone ? "alert" : "check"} className={toast.tone ?? "success"} />
      {toast.message}
    </div>
  );
  return (
    <div className="toasts">
      <div role="status">{!toast?.tone && view}</div>
      <div role="alert">{toast?.tone && view}</div>
    </div>
  );
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/app-api/admin${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  }).catch(() => {
    throw new Error(NO_CONNECTION);
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Something went wrong. Please try again.");
  return data as T;
}

// A title's link lies over its whole row, so it shows the tooltip of what is under it there
function showTip(e: MouseEvent) {
  const link = e.target as HTMLElement;
  if (!link.matches(".tbl .title")) return;
  const tip = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el !== link && el.matches("[title]"));
  link.title = tip?.getAttribute("title") ?? "";
}

// The frame every page sits in: the title, the tabs between the app's pages (switched without reloading), and short
// messages after an action
export function Shell({ pending, children }: { pending: ReactNode; children: ReactNode }) {
  const pathname = usePathname() || "/";
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((message: string, tone?: "danger") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone, close: () => setToast(null) });
    // An error stays longer, and screen readers announce it at once
    timer.current = setTimeout(() => setToast(null), tone ? 7000 : 4500);
  }, []);

  const current = NAV.slice()
    .reverse()
    .find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)))?.href;

  // On a phone the tabs scroll sideways: the page's own tab comes into view
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const tab = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    if (tab) tabs.current!.scrollLeft = tab.offsetLeft - (tabs.current!.clientWidth - tab.offsetWidth) / 2;
  }, [current]);

  return (
    <ToastContext.Provider value={show}>
      <ToastNow.Provider value={toast}>
        <main className="page" onMouseMove={showTip}>
          <h1>Reviews</h1>
          <nav className="tabs" aria-label="Honest Reviews" ref={tabs}>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={n.href === current ? "page" : undefined}>
                {n.label}
                {n.href === "/reviews" && pending}
              </Link>
            ))}
          </nav>
          {children}
        </main>
        <ToastView />
      </ToastNow.Provider>
    </ToastContext.Provider>
  );
}
