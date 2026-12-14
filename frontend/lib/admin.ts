import { summariesOverview } from "./ai";
import type { SwellBackendAPI, SwellRequestContext } from "@swell/apps-sdk";
import { REJECT_REASONS, type RejectReason, type Review } from "./reviews";
import { loadSettings, readSettings } from "./settings";
import { appPath, fail } from "./swell";

export const ADMIN_FIELDS =
  "id,product_id,account_id,order_id,rating,title,body,name,email,photos,status,rejected_reason,date_published,date_created,verified_buyer,employee,featured,helpful_count,reply,source,storefront_id,history,answers";

export interface ListQuery {
  status?: string;
  search?: string;
  stars?: number;
  product?: string;
  account?: string;
  verified?: boolean;
  photos?: boolean;
  featured?: boolean;
  imported?: boolean;
  waiting?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

const ID = /^[a-f0-9]{24}$/;
const WAIT_DAYS = 7;

export function listQueryFrom(params: URLSearchParams): ListQuery {
  const flag = (k: string) => (params.get(k) === "1" ? true : undefined);
  return {
    status: params.get("status") || undefined,
    search: params.get("search") || undefined,
    stars: Number(params.get("stars")) || undefined,
    product: params.get("product") || undefined,
    account: params.get("account") || undefined,
    verified: flag("verified"),
    photos: flag("photos"),
    featured: flag("featured"),
    imported: flag("imported"),
    waiting: flag("waiting"),
    sort: params.get("sort") || undefined,
    page: Number(params.get("page")) || 1,
    limit: Number(params.get("limit")) || 25,
  };
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function whereFor(q: ListQuery): Record<string, unknown> {
  const where: Record<string, unknown> = { deleted: { $ne: true } };
  if (q.status && ["submitted", "approved", "rejected"].includes(q.status)) where.status = q.status;
  if (q.stars && q.stars >= 1 && q.stars <= 5) where.rating = q.stars;
  if (q.product && ID.test(q.product)) where.product_id = q.product;
  if (q.account && ID.test(q.account)) where.account_id = q.account;
  if (q.verified) where.verified_buyer = true;
  if (q.photos) where["photos.0.file"] = { $exists: true };
  if (q.featured) where.featured = true;
  if (q.imported) where.source = "import";
  if (q.waiting) {
    where.status = "submitted";
    where.date_created = { $lt: new Date(Date.now() - WAIT_DAYS * 86_400_000).toISOString() };
  }
  const search = (q.search || "").trim().slice(0, 100);
  if (search) {
    const re = { $regex: escapeRegex(search), $options: "i" };
    where.$or = [{ title: re }, { body: re }, { name: re }, { email: re }];
  }
  return where;
}

const SORTS: Record<string, string> = {
  newest: "date_created desc",
  oldest: "date_created asc",
  highest: "rating desc, date_created desc",
  lowest: "rating asc, date_created desc",
  helpful: "helpful_count desc, date_created desc",
};

export async function listReviews(backend: SwellBackendAPI, context: SwellRequestContext, q: ListQuery) {
  const limit = Math.min(100, Math.max(1, q.limit || 25));
  const page = Math.max(1, q.page || 1);
  const result = await backend.get<{ count: number; results: Review[] }>(appPath(context, "reviews"), {
    where: whereFor(q),
    sort: SORTS[q.sort || "newest"] || SORTS.newest,
    fields: ADMIN_FIELDS,
    expand: "product",
    limit,
    page,
  });
  const count = result?.count ?? 0;
  return { reviews: (result?.results ?? []).map(adminReview), count, page, pages: Math.max(1, Math.ceil(count / limit)) };
}

export function adminReview(r: Review) {
  return {
    ...r,
    product: r.product ? { id: r.product.id, name: r.product.name ?? "", slug: r.product.slug ?? "", image: r.product.images?.[0]?.file?.url ?? null } : null,
  };
}
export type AdminReview = ReturnType<typeof adminReview>;

export type Action =
  | { action: "publish" }
  | { action: "hide"; reason: RejectReason }
  | { action: "feature"; value: boolean }
  | { action: "employee"; value: boolean }
  | { action: "reply"; body: string }
  | { action: "photo"; index: number; hidden: boolean }
  | { action: "delete" };

export function parseAction(input: Record<string, unknown>): Action {
  switch (input.action) {
    case "publish":
    case "delete":
      return { action: input.action };
    case "hide":
      if (typeof input.reason !== "string" || !Object.hasOwn(REJECT_REASONS, input.reason)) fail("Choose why this review is hidden.");
      return { action: "hide", reason: input.reason as RejectReason };
    case "feature":
    case "employee":
      return { action: input.action, value: input.value === true };
    case "reply": {
      const body = typeof input.body === "string" ? input.body.trim().slice(0, 5000) : "";
      return { action: "reply", body };
    }
    case "photo": {
      const index = Number(input.index);
      if (!Number.isInteger(index) || index < 0 || index > 9) fail("Unknown photo");
      return { action: "photo", index, hidden: input.hidden === true };
    }
    default:
      fail("Unknown action");
  }
}

// One change to one review, recorded in its history with who made it and when
export async function applyAction(backend: SwellBackendAPI, context: SwellRequestContext, userId: string, id: string, act: Action) {
  if (!ID.test(id)) fail("Unknown review", 404);
  const path = `${appPath(context, "reviews")}/${id}`;
  const review = await backend.get<Review | null>(path, { fields: ADMIN_FIELDS });
  if (!review || review.deleted) fail("Unknown review", 404);
  const now = new Date().toISOString();
  const entry = (action: string, reason?: string) => ({ action, ...(reason ? { reason } : {}), user_id: userId, date: now });
  let update: Record<string, unknown>;
  switch (act.action) {
    case "publish":
      update = { status: "approved", published: true, rejected_reason: null, date_published: review.date_published || now, history: { $push: entry("published") } };
      break;
    case "hide":
      update = { status: "rejected", published: false, rejected_reason: act.reason, featured: false, history: { $push: entry("hidden", act.reason) } };
      break;
    case "feature":
      if (act.value && review.status !== "approved") fail("Publish a review before featuring it.");
      update = { featured: act.value, history: { $push: entry(act.value ? "featured" : "unfeatured") } };
      break;
    case "employee":
      update = { employee: act.value, history: { $push: entry(act.value ? "marked_employee" : "unmarked_employee") } };
      break;
    case "reply":
      update = act.body
        ? { reply: { body: act.body, date: now, user_id: userId }, history: { $push: entry(review.reply?.body ? "reply_edited" : "replied") } }
        : { reply: null, history: { $push: entry("reply_removed") } };
      break;
    case "photo": {
      const photos = [...(review.photos || [])];
      if (!photos[act.index]) fail("Unknown photo");
      photos[act.index] = { ...photos[act.index], hidden: act.hidden };
      update = { photos: { $set: photos }, history: { $push: entry(act.hidden ? "photo_hidden" : "photo_shown") } };
      break;
    }
    case "delete":
      update = { deleted: true, published: false, featured: false, history: { $push: entry("deleted") } };
      break;
  }
  return adminReview(await backend.put<Review>(path, update));
}

// The Overview: counts, the store's rating, and what needs attention: the review counts, the newest reviews, and the
// lowest-rated products.
export async function overview(backend: SwellBackendAPI, context: SwellRequestContext) {
  const reviews = appPath(context, "reviews");
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const waitBefore = Date.now() - WAIT_DAYS * 86_400_000;

  // Each number is its own count query, run together, so stores of any size get exact numbers
  const tally = async () => {
    const live = { deleted: { $ne: true } };
    const count = (where: Record<string, unknown>) =>
      backend.get<{ count: number }>(reviews, { where: { ...live, ...where }, limit: 1, fields: "id" }).then((r) => r?.count ?? 0);
    const created = (op: "$gte" | "$lt", date: number) => ({ date_created: { [op]: new Date(date).toISOString() } });
    const [pending, published, hidden, thisMonth, waiting, ...byStar] = await Promise.all([
      count({ status: "submitted" }),
      count({ status: "approved" }),
      count({ status: "rejected" }),
      count(created("$gte", monthStart.getTime())),
      count({ status: "submitted", ...created("$lt", waitBefore) }),
      ...[1, 2, 3, 4, 5].flatMap((n) => [count({ status: "approved", rating: n }), count({ status: "rejected", rating: n })]),
    ]);
    const counts = { pending, published, hidden, thisMonth, waiting };
    const stars = [1, 2, 3, 4, 5].map((n, i) => ({ stars: n, published: byStar[i * 2], hidden: byStar[i * 2 + 1] }));
    return { counts, stars };
  };

  const [{ counts, stars }, newest, lowest, googleFeed, summaries] = await Promise.all([
    tally(),
    listReviews(backend, context, { limit: 5 }),
    backend.get<{ results: Record<string, any>[] }>("/products", {
      where: { [`$app.${context.appId}.review_count`]: { $gt: 0 } },
      sort: `$app.${context.appId}.rating asc`,
      fields: "id,name,slug,images,$app",
      limit: 5,
    }),
    googleFeedUrl(backend, context),
    loadSettings(backend).then((raw) => summariesOverview(backend, context, raw)),
  ]);
  const total = stars.reduce((sum, s) => sum + s.published * s.stars, 0);
  return {
    counts,
    rating: counts.published ? Math.round((total / counts.published) * 10) / 10 : 0,
    stars,
    googleFeed,
    summaries,
    newest: newest.reviews,
    lowest: (lowest?.results ?? []).map((p) => ({
      id: p.id as string,
      name: p.name as string,
      image: (p.images?.[0]?.file?.url ?? null) as string | null,
      rating: Number(p.$app?.[context.appId]?.rating) || 0,
      count: Number(p.$app?.[context.appId]?.review_count) || 0,
    })),
  };
}

// The Google reviews feed's address, on the store's own address from the review request settings, else on its primary
// storefront. null when neither is known.
async function googleFeedUrl(backend: SwellBackendAPI, context: SwellRequestContext): Promise<string | null> {
  const raw = await loadSettings(backend);
  const own = String(raw?.requests?.store_url || "").trim().replace(/\/+$/, "");
  let base = /^https:\/\/[^/]+$/.test(own) ? own : null;
  if (!base) {
    const primary = await backend
      .get<{ results?: { slug?: string }[] }>("/:storefronts", { where: { primary: true }, fields: "slug", limit: 1 })
      .catch(() => null);
    const slug = primary?.results?.[0]?.slug;
    if (slug) base = `https://${slug}.swell.store`;
  }
  return base ? `${base}/.swell/apps/${context.appId}/google-reviews` : null;
}

// A customer made anonymous, for a privacy request: their reviews keep their words but lose their name, email, photos
// and account link (guest reviews written with the same email included); their review requests and helpful votes
// lose what identifies them.
export async function anonymizeCustomer(backend: SwellBackendAPI, context: SwellRequestContext, userId: string, accountId: string) {
  if (!ID.test(accountId)) fail("Unknown customer", 404);
  const account = await backend.get<{ email?: string } | null>(`/accounts/${accountId}`, { fields: "email" });
  const email = account?.email?.toLowerCase();
  const date = new Date().toISOString();
  const reviews = appPath(context, "reviews");
  const done = await eachPage(backend, reviews, email ? { $or: [{ account_id: accountId }, { email }] } : { account_id: accountId }, async (id, record) => {
    // The photos' files go too, so their addresses stop working
    for (const p of record.photos ?? []) if (p?.file?.id) await backend.delete(`/:files/${p.file.id}`).catch(() => null);
    return backend.put(`${reviews}/${id}`, {
      account_id: null,
      name: null,
      email: null,
      email_confirmed: false,
      ip_hash: null,
      photos: { $set: [] },
      history: { $push: { action: "anonymized", user_id: userId, date } },
    });
  });
  const questions = appPath(context, "questions");
  await eachPage(backend, questions, email ? { $or: [{ account_id: accountId }, { email }] } : { account_id: accountId }, (id) =>
    backend.put(`${questions}/${id}`, { account_id: null, name: null, email: null, url: null, ip_hash: null }),
  );
  const requests = appPath(context, "review-requests");
  await eachPage(backend, requests, email ? { $or: [{ account_id: accountId }, { email }] } : { account_id: accountId }, (id) =>
    backend.put(`${requests}/${id}`, { account_id: null, email: null, first_name: null }),
  );
  const votes = appPath(context, "votes");
  await eachPage(backend, votes, { voter: `account:${accountId}` }, (id) => backend.put(`${votes}/${id}`, { voter: `expired:${id}` }));
  return done;
}

// Runs a change on every record matching `where`, 100 at a time; the change must make the record stop matching
type PageRecord = { id: string; photos?: { file?: { id?: string } }[] };

async function eachPage(backend: SwellBackendAPI, path: string, where: Record<string, unknown>, change: (id: string, record: PageRecord) => Promise<unknown>) {
  let done = 0;
  for (let round = 0; round < 50; round++) {
    const page = await backend.get<{ results: PageRecord[] }>(path, { where, fields: "id,photos", limit: 100 });
    const list = page?.results ?? [];
    if (!list.length) break;
    await Promise.all(list.map((r) => change(r.id, r)));
    done += list.length;
  }
  return done;
}

// Review requests: whether they're on, how many were sent, skipped or are waiting, and the newest ones
export async function requestsOverview(backend: SwellBackendAPI, context: SwellRequestContext) {
  const path = appPath(context, "review-requests");
  const count = (status: string) => backend.get<{ count: number }>(path, { where: { status }, limit: 1, fields: "id" }).then((r) => r?.count ?? 0);
  const [raw, list, scheduled, sent, skipped] = await Promise.all([
    loadSettings(backend),
    backend.get<{ results: Record<string, any>[] }>(path, {
      sort: "date_created desc",
      limit: 50,
      fields: "id,order_id,first_name,email,items,status,skipped_reason,date_scheduled,date_sent,reminder_status,reminder_skipped_reason,date_reminder_scheduled,date_reminder_sent,date_created",
      expand: "order",
    }),
    count("scheduled"),
    count("sent"),
    count("skipped"),
  ]);
  const settings = readSettings(raw);
  return {
    enabled: settings.requests.enabled,
    days: settings.requests.days,
    reminder: settings.requests.reminder,
    reminderDays: settings.requests.reminderDays,
    counts: { scheduled, sent, skipped },
    requests: (list?.results ?? []).map((r) => ({
      id: r.id as string,
      order: (r.order ? { id: r.order.id, number: r.order.number } : { id: r.order_id }) as { id: string; number?: string },
      name: (r.first_name || "") as string,
      email: (r.email || "") as string,
      items: ((r.items || []) as Record<string, any>[]).map((i): { name: string; reviewed: boolean } => ({ name: String(i.name ?? ""), reviewed: Boolean(i.reviewed) })),
      status: r.status as "scheduled" | "sent" | "skipped",
      skipped_reason: (r.skipped_reason || null) as string | null,
      date_scheduled: (r.date_scheduled || null) as string | null,
      date_sent: (r.date_sent || null) as string | null,
      reminder: r.reminder_status
        ? {
            status: r.reminder_status as "scheduled" | "sent" | "skipped",
            skipped_reason: (r.reminder_skipped_reason || null) as string | null,
            date_scheduled: (r.date_reminder_scheduled || null) as string | null,
            date_sent: (r.date_reminder_sent || null) as string | null,
          }
        : null,
    })),
  };
}
export type RequestsOverview = Awaited<ReturnType<typeof requestsOverview>>;
