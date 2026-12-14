import { listAnswered } from "@/lib/questions";
import { cleanText, displayName, findProduct, isEmail } from "@/lib/reviews";
import { loadSettings, storeLocale, withTranslations } from "@/lib/settings";
import { appPath, backendOf, fail, handle, ipHash, json, readJson, storefrontContext } from "@/lib/swell";
import { shopperLanguage, storefrontText } from "@/lib/text";

// The Product questions block's data: the product's answered questions, newest answer first, and the block's words in
// the shopper's language. The same for every shopper, so browsers may keep it a minute.
export function GET(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const backend = backendOf(context);
    const url = new URL(request.url);
    const [raw, product, ownLocale] = await Promise.all([
      loadSettings(backend),
      findProduct(backend, context, url.searchParams.get("product") || ""),
      storeLocale(backend, context.storeId),
    ]);
    if (!product) return json({ error: "Product not found" }, 404);
    const locale = url.searchParams.get("locale");
    const { lang, text } = storefrontText(await withTranslations(backend, context.appId, raw, locale, ownLocale), locale, ownLocale);
    const page = Math.min(500, Math.max(1, Number(url.searchParams.get("page")) || 1));
    const limit = Math.min(30, Math.max(1, Number(url.searchParams.get("limit")) || 5));
    const list = await listAnswered(backend, context, product.id, page, limit);
    return json({ ...list, signedIn: Boolean(context.accountId), lang, text }, 200, context.accountId ? "private, no-store" : "public, max-age=60");
  });
}

interface Asked {
  product?: unknown;
  body?: unknown;
  name?: unknown;
  email?: unknown;
  locale?: unknown; // the page's language
  url?: unknown; // the page's address, which the answer email links to
  website?: unknown; // a field shoppers never see: only bots fill it
}

const HOUR = 3_600_000;

// A shopper's question. It waits for the store's answer and shows only with it. The answer is emailed to the account's
// address, or the one a guest gives.
export function POST(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const input = await readJson<Asked>(request);
    if (typeof input.website === "string" && input.website.trim()) return json({ status: "submitted" });

    const backend = backendOf(context);
    const [product, ownLocale] = await Promise.all([findProduct(backend, context, String(input.product || "")), storeLocale(backend, context.storeId)]);
    if (!product) fail("This product can't be reviewed.", 404, "product_unavailable");
    const body = cleanText(input.body, 1000);
    if (body.length < 10) fail("Write your question: at least 10 characters.", 400, "question_short");

    const account = context.accountId
      ? await backend.get<Record<string, any> | null>(`/accounts/${context.accountId}`, { fields: "email,first_name,last_name" })
      : null;
    let email = String(account?.email || "").trim().toLowerCase();
    if (!email) {
      email = cleanText(input.email, 254).toLowerCase();
      if (!isEmail(email)) fail("Enter your email address.", 400, "enter_email");
    }
    const name = cleanText(input.name, 60).replace(/\n/g, " ") || displayName(account?.first_name, account?.last_name);

    const questions = appPath(context, "questions");
    const hash = await ipHash(context);
    if (hash) {
      const recent = await backend.get<{ count: number }>(questions, {
        where: { ip_hash: hash, date_created: { $gt: new Date(Date.now() - HOUR).toISOString() } },
        limit: 1,
        fields: "id",
      });
      if ((recent?.count ?? 0) >= 5) fail("You've asked several questions in the last hour. Please try again later.", 429, "too_many_questions");
    }

    // Only a page on this storefront: the answer email links to it
    let pageUrl: string | null = null;
    try {
      const u = new URL(String(input.url || ""));
      if (u.protocol === "https:" && context.storefrontHost && u.host === context.storefrontHost) pageUrl = `${u.origin}${u.pathname}`;
    } catch {
      pageUrl = null;
    }

    const created = await backend.post<{ id?: string }>(questions, {
      product_id: product.id,
      account_id: context.accountId || null,
      body,
      ...(name ? { name } : {}),
      email,
      url: pageUrl,
      status: "submitted",
      published: false,
      locale: shopperLanguage(input.locale, ownLocale),
      storefront_id: context.storefrontId,
      ip_hash: hash,
    });
    if (!created?.id) fail("Your question couldn't be sent. Please try again.", 500, "question_failed");
    return json({ status: "submitted" });
  });
}
