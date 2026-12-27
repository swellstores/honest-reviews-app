"use client";

import { useSyncExternalStore } from "react";
import * as dates from "@/lib/dates";

// A date in the store's time zone, with the full date and time in its tooltip. The dashboard says the zone while the
// page opens (public/dashboard-theme.js); until then, and where it doesn't, dates are in UTC. `ago` writes the last
// week as "3h ago".
const subscribe = (changed: () => void) => {
  window.addEventListener("dashboard-theme", changed);
  return () => window.removeEventListener("dashboard-theme", changed);
};

export default function When({ iso, ago }: { iso?: string | null; ago?: boolean }) {
  const zone = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.timeZone || "UTC",
    () => "UTC",
  );
  if (!iso) return null;
  return (
    <time dateTime={iso} title={dates.dateFull(iso, zone)} suppressHydrationWarning>
      {ago ? dates.ago(iso, zone) : dates.dateShort(iso, zone)}
    </time>
  );
}
