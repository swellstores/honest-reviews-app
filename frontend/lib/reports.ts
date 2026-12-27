import type { SwellBackendAPI, SwellRequestContext } from "@swell/apps-sdk";
import { appPath } from "./swell";

export interface MonthRow {
  month: string; // 2026-12
  sent: number; // review requests sent that month
  reviewed: number; // of those, requests with at least one review
  reviews: number; // reviews published that month
  average: number | null; // their average stars, one decimal
}

// The last 12 months (UTC), oldest first: review requests and their conversion, and reviews published with their
// average rating. Each number is its own count or sum query, run together, so stores of any size get exact numbers.
export async function monthlyReport(backend: SwellBackendAPI, context: SwellRequestContext): Promise<MonthRow[]> {
  const requests = appPath(context, "review-requests");
  const reviews = appPath(context, "reviews");
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, i) => {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    return { month: start.toISOString().slice(0, 7), range: { $gte: start.toISOString(), $lt: end.toISOString() } };
  });
  const count = (path: string, where: Record<string, unknown>) =>
    backend
      .get<{ count: number }>(path, { where, limit: 1, fields: "id" })
      .then((r) => r?.count ?? 0);
  return Promise.all(
    months.map(async ({ month, range }) => {
      const [sent, reviewed, group] = await Promise.all([
        count(requests, { status: "sent", date_sent: range }),
        count(requests, { status: "sent", date_sent: range, "items.reviewed": true }),
        backend.get<Record<string, any> | null>(`${reviews}/:group`, { where: { published: true, date_published: range }, count: { $sum: 1 }, total: { $sum: "rating" } }),
      ]);
      const n = Number(group?.count) || 0;
      return { month, sent, reviewed, reviews: n, average: n ? Math.round((Number(group?.total) / n) * 10) / 10 : null };
    }),
  );
}

// A chart's scale for numbers up to `max`, of any size: 0, a middle and a top on round whole numbers
export function niceTicks(max: number) {
  const size = 10 ** Math.floor(Math.log10(max / 2));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * size).find((s) => Number.isInteger(s) && s * 2 >= max)!;
  return [0, step, step * 2];
}
