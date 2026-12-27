// Dates written like the dashboard's own, in the store's time zone. No imports, so the browser bundle stays free of
// server code. A date that can't be read gives "".
const DAY = 86_400_000;

const write = (iso: string | null | undefined, timeZone: string, options: Intl.DateTimeFormatOptions) => {
  const date = new Date(iso || NaN);
  if (Number.isNaN(date.getTime())) return "";
  // An imported date without a time is kept as midnight UTC: the same day in every zone
  return new Intl.DateTimeFormat("en-US", { timeZone: date.getTime() % DAY ? timeZone : "UTC", ...options }).format(date);
};

// "Oct 3", or "Oct 3, 2025" for another year than this one
export function dateShort(iso: string | null | undefined, zone: string, now = Date.now()) {
  const year = write(iso, zone, { year: "numeric" });
  return write(iso, zone, { month: "short", day: "numeric", ...(year === write(new Date(now).toISOString(), zone, { year: "numeric" }) ? {} : { year: "numeric" }) });
}

// "Oct 3, 2026, 2:05 PM"
export function dateFull(iso: string | null | undefined, zone: string) {
  return write(iso, zone, { dateStyle: "medium", timeStyle: "short" });
}

// "just now", "12m ago", "3h ago", "4d ago", then the date
export function ago(iso: string | null | undefined, zone: string, now = Date.now()) {
  const past = now - new Date(iso || NaN).getTime();
  // A minute ahead is only another clock's
  if (!(past > -60_000 && past < 7 * DAY)) return dateShort(iso, zone, now);
  if (past < 60_000) return "just now";
  if (past < 3_600_000) return `${Math.floor(past / 60_000)}m ago`;
  if (past < DAY) return `${Math.floor(past / 3_600_000)}h ago`;
  return `${Math.floor(past / DAY)}d ago`;
}
