"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/reviews", label: "All reviews" },
  { href: "/questions", label: "Questions" },
  { href: "/requests", label: "Requests" },
  { href: "/reports", label: "Reports" },
  { href: "/import", label: "Import & export" },
];

type Toast = { message: string; tone?: "danger" };
const ToastContext = createContext<(message: string, tone?: "danger") => void>(() => {});
export const useToast = () => useContext(ToastContext);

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

// The frame every page sits in: the title, the tabs between the app's pages (switched without reloading), and short
// messages after an action. It also follows the dashboard's light or dark theme while the page is open.
export function Shell({ pending, children }: { pending: ReactNode; children: ReactNode }) {
  const pathname = usePathname() || "/";
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((message: string, tone?: "danger") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, tone });
    // An error stays longer, and screen readers announce it at once
    timer.current = setTimeout(() => setToast(null), tone ? 7000 : 4500);
  }, []);

  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.data?.type !== "swell:theme") return;
      const scheme = event.data.scheme === "dark" ? "dark" : "light";
      document.documentElement.dataset.theme = scheme;
      (window as { SwellUI?: { setTheme?: (theme: string) => void } }).SwellUI?.setTheme?.(scheme);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "swell:theme:get" }, "*");
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const current = NAV.slice()
    .reverse()
    .find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)))?.href;

  return (
    <ToastContext.Provider value={show}>
      <main className="page">
        <div className="page-head">
          <h1>Reviews</h1>
        </div>
        <nav className="tabs" aria-label="Honest Reviews">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={n.href === current ? "page" : undefined}>
              {n.label}
              {n.href === "/reviews" && pending}
            </Link>
          ))}
        </nav>
        {children}
      </main>
      {toast && (
        <div className={`toast${toast.tone ? ` ${toast.tone}` : ""}`} role={toast.tone ? "alert" : "status"} aria-live={toast.tone ? "assertive" : "polite"}>
          {toast.message}
        </div>
      )}
    </ToastContext.Provider>
  );
}
