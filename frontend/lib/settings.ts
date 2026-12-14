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

// Swell keeps the merchant's translations of the storefront text apart from the settings, and answers a read in a
// language with the store's own text wherever nothing is translated. For a page in another language than the store's,
// this adds what is translated (what differs) under $locale, where storefrontText reads it.
export async function withTranslations(backend: SwellBackendAPI, appId: string, raw: Raw, locale?: string | null, ownLocale?: string | null): Promise<Raw> {
  const language = (code: string) => code.toLowerCase().split(/[-_]/)[0];
  if (!locale || !/^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8}){0,2}$/.test(locale) || language(locale) === language(ownLocale || "en")) return raw;
  try {
    const localized = await backend.get<Raw>(`/settings/${appId}`, { $locale: locale, fields: "text,labels,form" });
    const translated: Raw = {};
    for (const section of ["text", "labels"]) {
      const values = Object.entries(localized?.[section] ?? {}).filter(([key, value]) => value !== raw?.[section]?.[key]);
      translated[section] = Object.fromEntries(values);
    }
    // The review form questions, read row by row in this language (lib/form.ts)
    if (Array.isArray(localized?.form?.questions)) translated.form = { questions: localized.form.questions };
    return { ...raw, $locale: { [locale]: translated } };
  } catch (error) {
    console.error("Storefront text translations read failed", error);
    return raw;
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
