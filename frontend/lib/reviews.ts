import type { SwellBackendAPI, SwellRequestContext } from "@swell/apps-sdk";
import { appPath, fail } from "./swell";
import type { TextKey } from "./text";

import { REJECT_REASONS, STATUS_LABELS, type RejectReason, type Status } from "./labels";
export { REJECT_REASONS, STATUS_LABELS, type RejectReason, type Status };

export interface Review {
  id: string;
  product_id: string;
  account_id?: string | null;
  order_id?: string | null;
  rating: number;
  title?: string;
  body: string;
  name?: string;
  email?: string;
  photos?: { file?: { id?: string; url?: string }; hidden?: boolean }[];
  status: Status;
  rejected_reason?: RejectReason;
  date_published?: string;
  date_created?: string;
  verified_buyer?: boolean;
  employee?: boolean;
  featured?: boolean;
  helpful_count?: number;
  reply?: { body?: string; date?: string } | null;
  source?: "form" | "request" | "import";
  storefront_id?: string;
  deleted?: boolean;
  product?: { id: string; name?: string; slug?: string; images?: { file?: { url?: string } }[] };
  history?: { action: string; reason?: string; user_id?: string; date: string }[];
  answers?: Record<string, number> | null; // its answers to the review form questions (lib/form.ts)
}

// A reviewer's name to show, or "" for none: reviews from before kept English stand-ins in the name, which now come
// from Storefront text in the page's language
const STAND_INS = new Set(["A shopper", "Former customer"]);
export const reviewerName = (name?: string | null) => (name && !STAND_INS.has(name) ? name : "");

// What shoppers may see of a review. Never the email, account, order, address hash or history.
export function publicReview(r: Review) {
  return {
    id: r.id,
    rating: r.rating,
    title: r.title || "",
    body: r.body,
    // No name: the block shows the anonymous_name text in the page's language
    name: reviewerName(r.name),
    date: r.date_published || r.date_created || null,
    verified: Boolean(r.verified_buyer),
    employee: Boolean(r.employee),
    helpful: r.helpful_count || 0,
    photos: (r.photos || []).filter((p) => !p.hidden && p.file?.url).map((p) => ({ url: p.file!.url! })),
    reply: r.reply?.body ? { body: r.reply.body, date: r.reply.date || null } : null,
    answers: r.answers && typeof r.answers === "object" ? r.answers : {},
  };
}
export type PublicReview = ReturnType<typeof publicReview>;

export const PUBLIC_FIELDS =
  "id,rating,title,body,name,date_published,date_created,verified_buyer,employee,helpful_count,photos,reply,answers";

export const SORTS = {
  newest: "date_published desc",
  highest: "rating desc, date_published desc",
  lowest: "rating asc, date_published desc",
  helpful: "helpful_count desc, date_published desc",
  photos: "date_published desc",
} as const;
export type Sort = keyof typeof SORTS;

// Shown to shoppers: published and not deleted (kept in one field so storefronts can filter on it)
export const published = (extra: Record<string, unknown> = {}) => ({ published: true, ...extra });

interface Page<T> {
  count: number;
  results: T[];
  page: number;
  pages?: Record<string, unknown>;
}

export async function listPublished(
  backend: SwellBackendAPI,
  context: SwellRequestContext,
  productId: string,
  { sort = "newest", stars, answer, page = 1, limit = 10 }: { sort?: Sort; stars?: number; answer?: { key: string; answer: number } | null; page?: number; limit?: number },
) {
  const where: Record<string, unknown> = published({ product_id: productId });
  if (stars) where.rating = stars;
  if (answer) where[`answers.${answer.key}`] = answer.answer;
  if (sort === "photos") where["photos.0.file"] = { $exists: true };
  const result = await backend.get<Page<Review>>(appPath(context, "reviews"), {
    where,
    sort: SORTS[sort],
    fields: PUBLIC_FIELDS,
    limit,
    page,
  });
  const count = result?.count ?? 0;
  return { reviews: (result?.results ?? []).map(publicReview), count, page, pages: Math.max(1, Math.ceil(count / limit)) };
}

export interface ProductInfo {
  id: string;
  name: string;
  slug: string;
  rating: number;
  count: number;
  counts: Record<string, number>;
  summary: Record<string, string> | null; // the AI summary of its reviews, per language code
  tags: string[];
}

// A product by id, or by its slug when the storefront gave only its address
export async function findProduct(backend: SwellBackendAPI, context: SwellRequestContext, idOrSlug: string): Promise<ProductInfo | null> {
  if (!/^[A-Za-z0-9_.-]{1,200}$/.test(idOrSlug)) return null;
  const product = await backend.get<Record<string, any> | null>(`/products/${encodeURIComponent(idOrSlug)}`, {
    fields: "id,name,slug,active,tags,$app",
  });
  // A product that isn't active isn't on the storefront, so neither are its rating and reviews
  if (!product?.id || product.active === false) return null;
  const app = product.$app?.[context.appId] ?? {};
  return {
    id: product.id,
    name: product.name ?? "",
    slug: product.slug ?? "",
    rating: Number(app.rating) || 0,
    count: Number(app.review_count) || 0,
    counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, ...(app.rating_counts ?? {}) },
    summary: app.summary?.text && typeof app.summary.text === "object" ? app.summary.text : null,
    tags: Array.isArray(product.tags) ? product.tags : [],
  };
}

// Verified buyer: the signed-in customer has a paid order for the product that wasn't canceled
export async function hasOrdered(backend: SwellBackendAPI, accountId: string, productId: string): Promise<string | null> {
  const order = await backend.get<{ id: string } | null>("/orders/:last", {
    account_id: accountId,
    items: { $elemMatch: { product_id: productId } },
    canceled: { $ne: true },
    draft: { $ne: true },
    paid: true,
    fields: "id",
  });
  return order?.id ?? null;
}

export interface RequestRecord {
  id: string;
  order_id: string;
  account_id?: string | null;
  email?: string;
  first_name?: string;
  token: string;
  status: string;
  items: { product_id: string; name?: string; reviewed?: boolean }[];
}

// A review request link's token: its order proves the buyer bought these products
export async function findRequest(backend: SwellBackendAPI, context: SwellRequestContext, token: unknown): Promise<RequestRecord | null> {
  if (typeof token !== "string" || !/^[a-f0-9]{48}$/.test(token)) return null;
  return backend.get<RequestRecord | null>(`${appPath(context, "review-requests")}/:last`, {
    token,
    fields: "id,order_id,account_id,email,first_name,token,status,items",
  });
}

// "Jane D." from a customer's name
export function displayName(first?: string, last?: string): string {
  const f = (first || "").trim();
  const l = (last || "").trim();
  if (!f && !l) return "";
  return l ? `${f} ${l[0].toUpperCase()}.`.trim() : f;
}

export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // Control characters out, line breaks kept (at most two in a row), whitespace runs collapsed
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function requireInt(value: unknown, min: number, max: number, message: string, textKey?: TextKey): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail(message, 400, textKey);
  return n;
}

// A product's rating from its published reviews, written onto the product: the same summary as the functions' own
// (functions/lib/rating.ts), for the import, which rates each product once per batch instead of once per review
export async function updateRating(backend: SwellBackendAPI, context: SwellRequestContext, productId: string) {
  const counts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  let total = 0;
  let n = 0;
  for (let page = 1; page <= 50; page++) {
    const result = await backend.get<{ results: { rating: number }[] }>(appPath(context, "reviews"), {
      where: { product_id: productId, published: true },
      fields: "rating",
      limit: 1000,
      page,
    });
    const list = result?.results ?? [];
    for (const { rating } of list) {
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) continue;
      counts[String(rating) as keyof typeof counts] += 1;
      total += rating;
      n += 1;
    }
    if (list.length < 1000) break;
  }
  await backend.put(`/products/${productId}`, {
    $app: { [context.appId]: { rating: n ? Math.round((total / n) * 10) / 10 : 0, review_count: n, rating_counts: { $set: counts } } },
  });
}
