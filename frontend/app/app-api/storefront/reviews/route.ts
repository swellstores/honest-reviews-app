import { answerFilter, cleanAnswers, formQuestions, questionsFor, type FormQuestion } from "@/lib/form";
import { summaryFor } from "@/lib/summary";
import { loadSettings, policyLines, readSettings, storeLocale, withTranslations } from "@/lib/settings";
import { shopperLanguage, storefrontText } from "@/lib/text";
import {
  cleanText,
  displayName,
  findProduct,
  findRequest,
  hasOrdered,
  isEmail,
  listPublished,
  publicReview,
  requireInt,
  SORTS,
  type Review,
  type Sort,
} from "@/lib/reviews";
import { appPath, backendOf, fail, handle, ipHash, json, readJson, sha256, storefrontContext } from "@/lib/swell";

// The Product reviews block's data: the product's rating, a page of its published reviews, and what the block needs
// to draw itself. The same for every shopper, so browsers may keep it a minute.
export function GET(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const backend = backendOf(context);
    const url = new URL(request.url);
    const productRef = url.searchParams.get("product") || "";
    const [raw, product, ownLocale] = await Promise.all([loadSettings(backend), findProduct(backend, context, productRef), storeLocale(backend, context.storeId)]);
    if (!product) return json({ error: "Product not found" }, 404);
    const settings = readSettings(raw);
    const locale = url.searchParams.get("locale");
    const translated = await withTranslations(backend, context.appId, raw, locale, ownLocale);
    const { lang, text } = storefrontText(translated, locale, ownLocale);
    const questions = questionsFor(formQuestions(translated, locale), product.tags);
    const answer = answerFilter(url.searchParams.get("answer"), questions);
    const sort = (url.searchParams.get("sort") || "newest") as Sort;
    const stars = Number(url.searchParams.get("stars")) || undefined;
    const page = Math.min(500, Math.max(1, Number(url.searchParams.get("page")) || 1));
    const limit = Math.min(30, Math.max(1, Number(url.searchParams.get("limit")) || 10));
    const list = await listPublished(backend, context, product.id, {
      sort: Object.hasOwn(SORTS, sort) ? sort : "newest",
      stars: stars && stars >= 1 && stars <= 5 ? stars : undefined,
      answer,
      page,
      limit,
    });
    // How many published reviews gave each answer, for the summary above the reviews
    const tallies = questions.length ? await answerCounts(backend, appPath(context, "reviews"), product.id, questions) : {};
    return json(
      {
        product: { id: product.id, rating: product.rating, count: product.count, counts: product.counts },
        // Written by AI from the reviews, when the store turned summaries on
        summary: raw.ai_summaries?.enabled ? summaryFor(product.summary, locale, ownLocale) : "",
        questions: questions.map((q) => ({ key: q.key, label: q.label, answers: q.answers, counts: tallies[q.key] ?? q.answers.map(() => 0) })),
        ...list,
        settings: { photos: settings.photos, helpful: settings.helpfulVotes, who: settings.whoCanReview },
        lang,
        text,
        policy: policyLines(settings, text),
      },
      200,
      "public, max-age=60",
    );
  });
}

interface Submission {
  product?: string;
  rating?: unknown;
  title?: unknown;
  body?: unknown;
  name?: unknown;
  email?: unknown;
  photos?: unknown;
  token?: unknown;
  website?: unknown; // a field shoppers never see: only bots fill it
  locale?: unknown; // the page's language
  answers?: unknown; // {question key: answer number}
}

const HOUR = 3_600_000;

export function POST(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const input = await readJson<Submission>(request);
    // A bot filled the hidden field: answer as if it worked, save nothing
    if (typeof input.website === "string" && input.website.trim()) return json({ status: "submitted" });

    const backend = backendOf(context);
    const [raw, product, ownLocale] = await Promise.all([
      loadSettings(backend),
      findProduct(backend, context, String(input.product || "")),
      storeLocale(backend, context.storeId),
    ]);
    if (!product) fail("This product can't be reviewed.", 404, "product_unavailable");
    const settings = readSettings(raw);
    const hash = await ipHash(context);

    const rating = requireInt(input.rating, 1, 5, "Choose from 1 to 5 stars.", "choose_rating");
    const body = cleanText(input.body, 5000);
    if (body.length < 10) fail("Tell other shoppers a little more: at least 10 characters.", 400, "body_short");
    const title = cleanText(input.title, 150).replace(/\n/g, " ");

    // Who's writing: a review request link, a signed-in customer, or a guest
    const link = input.token ? await findRequest(backend, context, input.token) : null;
    if (input.token && (!link || !link.items.some((i) => i.product_id === product.id))) {
      fail("This review link has expired or is for another product.", 400, "link_invalid");
    }
    const accountId = context.accountId || link?.account_id || null;
    const account = accountId
      ? await backend.get<Record<string, any> | null>(`/accounts/${accountId}`, { fields: "email,first_name,last_name" })
      : null;

    let orderId: string | null = link?.order_id ?? null;
    if (!orderId && context.accountId) orderId = await hasOrdered(backend, context.accountId, product.id);
    const verified = Boolean(orderId);

    if (settings.whoCanReview === "signed_in" && !context.accountId && !link) fail("Sign in to write a review.", 401, "sign_in_to_review");
    if (settings.whoCanReview === "verified" && !verified) fail("Only customers who bought this product can review it.", 403, "verified_only");

    let email = String(account?.email || link?.email || "").trim().toLowerCase();
    // Only an address from the customer's account or their review request is written to; a typed one never is
    const emailConfirmed = Boolean(email);
    if (!email) {
      email = cleanText(input.email, 254).toLowerCase();
      if (!isEmail(email)) fail("Enter your email address. It isn't shown with your review.", 400, "enter_email");
    }
    const name =
      cleanText(input.name, 60).replace(/\n/g, " ") ||
      displayName(account?.first_name, account?.last_name) ||
      displayName(link?.first_name);

    const reviews = appPath(context, "reviews");
    const mine = accountId ? { account_id: accountId } : { email };
    const already = await backend.get<{ id: string } | null>(`${reviews}/:last`, {
      product_id: product.id,
      deleted: { $ne: true },
      ...mine,
      fields: "id",
    });
    if (already) fail("You've already reviewed this product.", 409, "already_reviewed");

    if (hash) {
      const recent = await backend.get<{ count: number }>(reviews, {
        where: { ip_hash: hash, date_created: { $gt: new Date(Date.now() - HOUR).toISOString() } },
        limit: 1,
        fields: "id",
      });
      if ((recent?.count ?? 0) >= 5) fail("You've written several reviews in the last hour. Please try again later.", 429, "too_many_reviews");
    }

    const photos = settings.photos ? await ownPhotos(backend, context, input.photos) : [];
    const publish = verified && settings.publishing === "verified_now";
    const now = new Date().toISOString();
    const created = await backend.post<Review>(reviews, {
      product_id: product.id,
      account_id: accountId,
      order_id: orderId,
      rating,
      title,
      body,
      ...(name ? { name } : {}),
      email,
      email_confirmed: emailConfirmed,
      photos,
      answers: cleanAnswers(input.answers, questionsFor(formQuestions(raw), product.tags)),
      status: publish ? "approved" : "submitted",
      published: publish,
      ...(publish ? { date_published: now } : {}),
      verified_buyer: verified,
      source: link ? "request" : "form",
      storefront_id: context.storefrontId,
      // Emails about the review are sent in this language
      locale: shopperLanguage(input.locale, ownLocale),
      ip_hash: hash,
      history: publish ? [{ action: "submitted", date: now }, { action: "published", date: now }] : [{ action: "submitted", date: now }],
    });
    if (!created?.id) fail("Your review couldn't be saved. Please try again.", 500, "save_failed");

    if (link) {
      const items = link.items.map((i) => (i.product_id === product.id ? { ...i, reviewed: true } : i));
      await backend.put(`${appPath(context, "review-requests")}/${link.id}`, { items: { $set: items } }).catch(() => null);
    }
    return json({ status: created.status, review: publish ? publicReview(created) : null });
  });
}

// Photos this shopper uploaded through /photos, each named with the ticket only they got back: at most 4, each used once
async function ownPhotos(backend: ReturnType<typeof backendOf>, context: Parameters<typeof appPath>[0], list: unknown) {
  if (!Array.isArray(list)) return [];
  const uploads = appPath(context, "photo-uploads");
  const photos = [];
  for (const item of list.slice(0, 4)) {
    const id = (item as { id?: unknown })?.id;
    const ticket = (item as { ticket?: unknown })?.ticket;
    if (typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id) || typeof ticket !== "string" || !/^[a-f0-9]{48}$/.test(ticket)) continue;
    const upload = await backend.get<{ id: string } | null>(`${uploads}/:last`, { file_id: id, ticket_hash: await sha256(ticket), used: { $ne: true }, fields: "id" });
    if (!upload) continue;
    const file = await backend.get<Record<string, any> | null>(`/:files/${id}`, { fields: "id,url,content_type,width,height" }).catch(() => null);
    if (!file?.url) continue;
    await backend.put(`${uploads}/${upload.id}`, { used: true });
    photos.push({ file: { id: file.id, url: file.url, content_type: file.content_type, width: file.width, height: file.height }, hidden: false });
  }
  return photos;
}

// Each question's answers counted over the product's published reviews (up to 5,000 of them)
async function answerCounts(backend: ReturnType<typeof backendOf>, path: string, productId: string, questions: FormQuestion[]) {
  const counts: Record<string, number[]> = Object.fromEntries(questions.map((q) => [q.key, q.answers.map(() => 0)]));
  for (let page = 1; page <= 5; page++) {
    const result = await backend.get<{ results: { answers?: Record<string, number> }[] }>(path, {
      where: { product_id: productId, published: true, answers: { $exists: true } },
      fields: "answers",
      limit: 1000,
      page,
    });
    const list = result?.results ?? [];
    for (const r of list) for (const [key, n] of Object.entries(r.answers ?? {})) if (counts[key] && Number.isInteger(n) && counts[key][n] !== undefined) counts[key][n] += 1;
    if (list.length < 1000) break;
  }
  return counts;
}
