import type { SwellBackendAPI, SwellRequestContext } from "@swell/apps-sdk";

// The store's AI gateway status for this app (developers.swell.is "AI"): whether the store has AI billing at all,
// whether the merchant allowed AI for Honest Reviews, and whether a call could start now. null when unreadable.
export interface AiStatus {
  available: boolean;
  ai_enabled: boolean;
  can_spend: boolean;
}

export async function aiStatus(context: SwellRequestContext): Promise<AiStatus | null> {
  if (!context.accessToken || !context.adminUrl) return null;
  try {
    const res = await fetch(new URL("/ai/openai/v1/status", context.adminUrl), { headers: { Authorization: `Bearer ${context.accessToken}` } });
    if (!res.ok) return null;
    const s = (await res.json()) as Partial<AiStatus>;
    // A gateway from before `available` doesn't send it: treated as available
    return { available: s.available !== false, ai_enabled: Boolean(s.ai_enabled), can_spend: Boolean(s.can_spend) };
  } catch {
    return null;
  }
}

// What the Overview's AI summaries card shows. null hides the card: the store has no AI billing (Swell's rule: then
// no AI feature is mentioned anywhere), or the gateway couldn't be read.
export async function summariesOverview(backend: SwellBackendAPI, context: SwellRequestContext, settings: Record<string, any>) {
  const status = await aiStatus(context);
  if (!status?.available) return null;
  const summarized = await backend
    .get<{ count: number }>("/products", { where: { [`$app.${context.appId}.summary.count`]: { $gt: 0 } }, limit: 1, fields: "id" })
    .then((r) => r?.count ?? 0)
    .catch(() => 0);
  return { enabled: Boolean(settings?.ai_summaries?.enabled), allowed: status.ai_enabled, canSpend: status.can_spend, summarized };
}
export type SummariesOverview = Awaited<ReturnType<typeof summariesOverview>>;
