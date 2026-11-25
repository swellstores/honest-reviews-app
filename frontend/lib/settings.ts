import type { SwellBackendAPI } from "@swell/apps-sdk";

export type WhoCanReview = "anyone" | "signed_in" | "verified";
export type Publishing = "verified_now" | "hold_all";

export interface AppSettings {
  whoCanReview: WhoCanReview;
  publishing: Publishing;
  photos: boolean;
  helpfulVotes: boolean;
  requests: { enabled: boolean; days: number };
}

export const TEXT_DEFAULTS = {
  heading: "Customer reviews",
  write: "Write a review",
  empty: "No reviews yet. Be the first to review this product.",
  featured_heading: "What customers say",
  thanks_published: "Thanks! Your review is now on this page.",
  thanks_pending: "Thanks! Your review will appear once the store has checked it.",
};
export type StorefrontText = typeof TEXT_DEFAULTS;

type Raw = Record<string, any>;

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

export function readSettings(raw: Raw | null | undefined): AppSettings {
  const reviews = raw?.reviews ?? {};
  const requests = raw?.requests ?? {};
  const days = Number(requests.days);
  return {
    whoCanReview: pick(reviews.who_can_review, ["anyone", "signed_in", "verified"] as const, "anyone"),
    publishing: pick(reviews.publishing, ["verified_now", "hold_all"] as const, "verified_now"),
    photos: reviews.photos !== false,
    helpfulVotes: reviews.helpful_votes !== false,
    requests: { enabled: requests.enabled === true, days: Number.isFinite(days) ? Math.min(60, Math.max(0, days)) : 7 },
  };
}

// The storefront text for a language: the translation when the merchant gave one, else their text, else ours.
export function readText(raw: Raw | null | undefined, locale?: string): StorefrontText {
  const own = raw?.text ?? {};
  const lang = locale ? raw?.$locale?.[locale]?.text ?? raw?.$locale?.[locale.split("-")[0]]?.text ?? {} : {};
  const text = { ...TEXT_DEFAULTS };
  for (const key of Object.keys(text) as (keyof StorefrontText)[]) {
    const value = [lang[key], own[key]].find((v) => typeof v === "string" && v.trim());
    if (value) text[key] = String(value).trim().slice(0, 200);
  }
  return text;
}

export async function loadSettings(backend: SwellBackendAPI): Promise<Raw> {
  try {
    return (await backend.settings()) ?? {};
  } catch (error) {
    console.error("Settings read failed; using defaults", error);
    return {};
  }
}

// "How reviews work": what the EU and UK ask a store to tell shoppers about its reviews, from its own settings.
export function policyLines(settings: AppSettings): string[] {
  const who =
    settings.whoCanReview === "verified"
      ? "Only customers who bought a product can review it."
      : settings.whoCanReview === "signed_in"
        ? "Signed-in customers can review any product."
        : "Anyone can review a product.";
  const publish =
    settings.publishing === "verified_now"
      ? "Reviews from verified buyers appear at once; the store checks other reviews before they appear."
      : "The store checks every review before it appears.";
  return [
    who,
    "\"Verified buyer\" means we matched the review to an order for that product: the reviewer was signed in to an account that ordered it, or used the link in their review request email.",
    publish,
    "The store hides a review only if it is spam or fake, abusive, shares someone's personal information, isn't about the product, is illegal, or reveals confidential business information. Never because of its rating.",
    "Reviews marked \"Store employee\" come from someone connected to the store. Replies marked \"Store reply\" come from the store.",
    "Reviews aren't paid for or rewarded.",
  ];
}
