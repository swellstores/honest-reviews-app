import { loadSettings, readSettings } from "@/lib/settings";
import { findProduct, findRequest, hasOrdered } from "@/lib/reviews";
import { appPath, backendOf, handle, json, storefrontContext } from "@/lib/swell";
import type { TextKey } from "@/lib/text";

// What this shopper may do on this product page: never cached, since it depends on who is signed in.
export function GET(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const backend = backendOf(context);
    const url = new URL(request.url);
    const [raw, product] = await Promise.all([loadSettings(backend), findProduct(backend, context, url.searchParams.get("product") || "")]);
    if (!product) return json({ error: "Product not found" }, 404);
    const settings = readSettings(raw);
    const token = url.searchParams.get("review");
    const link = token ? await findRequest(backend, context, token) : null;
    const linkOk = Boolean(link?.items.some((i) => i.product_id === product.id));
    const accountId = context.accountId || (linkOk ? link?.account_id : null) || null;
    const verified = linkOk || (context.accountId ? Boolean(await hasOrdered(backend, context.accountId, product.id)) : false);

    let already = false;
    if (accountId) {
      already = Boolean(
        await backend.get(`${appPath(context, "reviews")}/:last`, { product_id: product.id, account_id: accountId, deleted: { $ne: true }, fields: "id" }),
      );
    }
    let canReview = !already;
    // reason: the storefront text key that tells the shopper why not
    let reason: TextKey | null = already ? "already_reviewed" : null;
    if (canReview && settings.whoCanReview === "signed_in" && !context.accountId && !linkOk) {
      canReview = false;
      reason = "sign_in_to_review";
    }
    if (canReview && settings.whoCanReview === "verified" && !verified) {
      canReview = false;
      reason = "verified_only";
    }
    return json({
      signedIn: Boolean(context.accountId),
      verified,
      canReview,
      reason,
      needsEmail: !accountId && !linkOk,
      link: token ? (linkOk ? "ok" : "invalid") : null,
      photos: settings.photos,
    });
  });
}
