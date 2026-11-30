import { requestsOverview } from "@/lib/admin";
import { loadSettings, readSettings } from "@/lib/settings";
import { adminContext, appPath, backendOf, fail, handle, json } from "@/lib/swell";

export function GET(request: Request) {
  return handle(async () => {
    const { context } = await adminContext(request);
    return json(await requestsOverview(backendOf(context), context));
  });
}

// Ask recent buyers: schedule requests now for orders fulfilled in the last N days that don't have one yet
export function POST(request: Request) {
  return handle(async () => {
    const { context } = await adminContext(request);
    const input = (await request.json().catch(() => ({}))) as { days?: number };
    const days = Number(input.days);
    if (!Number.isInteger(days) || days < 1 || days > 90) fail("Choose from 1 to 90 days.");
    const backend = backendOf(context);
    if (!readSettings(await loadSettings(backend)).requests.enabled) fail("Turn on review requests in the app's settings first.");
    const since = new Date(Date.now() - days * 86_400_000).toISOString();
    const orders = await backend.get<{ results: { id: string }[] }>("/orders", {
      where: { delivered: true, canceled: { $ne: true }, date_updated: { $gte: since } },
      fields: "id",
      limit: 500,
    });
    const path = appPath(context, "review-requests");
    const list = orders?.results ?? [];
    let queued = 0;
    // Five at a time; the app's queue-request function builds each, with the same rules as when an order is fulfilled
    for (let i = 0; i < list.length; i += 5) {
      const results = await Promise.all(
        list.slice(i, i + 5).map(async (order) => {
          const existing = await backend.get(`${path}/:last`, { order_id: order.id, fields: "id" });
          if (existing) return "exists";
          const res = await backend.functions
            .call<{ result?: string }>(context.appId, "queue-request", { order_id: order.id, now: true })
            .catch((e) => (console.error(e), null));
          return res?.result ?? "failed";
        }),
      );
      queued += results.filter((r) => r === "queued").length;
    }
    return json({ queued });
  });
}
