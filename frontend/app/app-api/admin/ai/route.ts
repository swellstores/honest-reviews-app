import { adminContext, backendOf, handle, json } from "@/lib/swell";

// Turns AI review summaries on or off. Products get summaries within about ten minutes of turning them on (the
// summarize-reviews function); turning them off hides them on the storefront at once.
export function POST(request: Request) {
  return handle(async () => {
    const { context } = await adminContext(request);
    const input = (await request.json().catch(() => null)) as { enabled?: unknown } | null;
    const enabled = input?.enabled === true;
    await backendOf(context).put(`/settings/${context.appId}`, { ai_summaries: { enabled } });
    return json({ enabled });
  });
}
