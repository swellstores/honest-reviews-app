import { applyAction, listQueryFrom, listReviews, parseAction } from "@/lib/admin";
import { adminContext, backendOf, fail, handle, json } from "@/lib/swell";

export function GET(request: Request) {
  return handle(async () => {
    const { context } = await adminContext(request);
    return json(await listReviews(backendOf(context), context, listQueryFrom(new URL(request.url).searchParams)));
  });
}

// The same change to several reviews: publish, hide (with a reason), feature, delete
export function POST(request: Request) {
  return handle(async () => {
    const { context, user } = await adminContext(request);
    const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!input) fail("Send JSON");
    const ids = Array.isArray(input.ids) ? input.ids.filter((id): id is string => typeof id === "string").slice(0, 100) : [];
    if (!ids.length) fail("Choose at least one review.");
    const act = parseAction(input);
    if (act.action === "reply" || act.action === "photo") fail("That can't be done to several reviews at once.");
    const backend = backendOf(context);
    const results = await Promise.allSettled(ids.map((id) => applyAction(backend, context, user.userId, id, act)));
    const failed = results.filter((r) => r.status === "rejected").length;
    return json({ done: ids.length - failed, failed });
  });
}
