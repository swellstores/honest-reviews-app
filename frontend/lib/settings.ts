import type { SwellBackendAPI } from "@swell/apps-sdk";
import type { StorefrontText } from "./text";

export type WhoCanReview = "anyone" | "signed_in" | "verified";
export type Publishing = "verified_now" | "hold_all";

export interface AppSettings {
  whoCanReview: WhoCanReview;
  publishing: Publishing;
  photos: boolean;
  helpfulVotes: boolean;
  requests: { enabled: boolean; days: number; reminder: boolean; reminderDays: number };
}

type Raw = Record<string, any>;

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

export function readSettings(raw: Raw | null | undefined): AppSettings {
  const reviews = raw?.reviews ?? {};
  const requests = raw?.requests ?? {};
  const days = Number(requests.days);
  const reminderDays = Number(requests.reminder_days);
  return {
    whoCanReview: pick(reviews.who_can_review, ["anyone", "signed_in", "verified"] as const, "anyone"),
    publishing: pick(reviews.publishing, ["verified_now", "hold_all"] as const, "verified_now"),
    photos: reviews.photos !== false,
    helpfulVotes: reviews.helpful_votes !== false,
    requests: {
      enabled: requests.enabled === true,
      days: Number.isFinite(days) ? Math.min(60, Math.max(0, days)) : 7,
      reminder: requests.reminder === true,
      reminderDays: Number.isInteger(reminderDays) && reminderDays >= 1 && reminderDays <= 30 ? reminderDays : 7,
    },
  };
}

export async function loadSettings(backend: SwellBackendAPI): Promise<Raw> {
  try {
    return (await backend.settings()) ?? {};
  } catch (error) {
    console.error("Settings read failed; using defaults", error);
    return {};
  }
}

// The store's own language (its default locale), kept for 10 minutes per store. null when it can't be read: then the
// storefront text takes English as the store's language.
const storeLocales = new Map<string, { at: number; code: string | null }>();
export async function storeLocale(backend: SwellBackendAPI, storeId: string): Promise<string | null> {
  const held = storeLocales.get(storeId);
  if (held && Date.now() - held.at < 600_000) return held.code;
  let code = held?.code ?? null;
  try {
    const details = await backend.get<{ locale?: unknown }>("/:details", { fields: "locale" });
    code = typeof details?.locale === "string" && details.locale ? details.locale : null;
  } catch (error) {
    console.error("Store language read failed", error);
  }
  storeLocales.set(storeId, { at: Date.now(), code });
  return code;
}

// "How reviews work": what the EU and UK ask a store to tell shoppers about its reviews, from its own settings, in the
// shopper's language.
export function policyLines(settings: AppSettings, text: StorefrontText): string[] {
  const who =
    settings.whoCanReview === "verified"
      ? text.policy_who_verified
      : settings.whoCanReview === "signed_in"
        ? text.policy_who_signed_in
        : text.policy_who_anyone;
  const publish = settings.publishing === "verified_now" ? text.policy_publish_now : text.policy_publish_hold;
  return [who, text.policy_verified_means, publish, text.policy_hiding, text.policy_marks, text.policy_not_rewarded];
}
