import { findProduct, publicReview, published, PUBLIC_FIELDS, type Review } from "@/lib/reviews";
import { loadSettings, readSettings, storeLocale, withTranslations } from "@/lib/settings";
import { storefrontText } from "@/lib/text";
import { appPath, backendOf, fail, handle, ipHash, json, readJson, sha256, storefrontContext } from "@/lib/swell";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/webp": "webp", "image/png": "png" };
const MAX_BASE64 = 1_000_000; // about 730 KB of image: the block shrinks photos to 1600 px before sending
const PER_HOUR = 20;

// One review photo, before the review is sent. The block re-encodes it in the browser, which also drops its location
// and camera data. The answer's ticket goes only to this shopper: their review must name it to attach the photo, so no
// one can attach another shopper's upload, and a changing address (mobile networks) doesn't lose it.
export function POST(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const input = await readJson<{ data?: string; type?: string }>(request, MAX_BASE64 + 200);
    const ext = TYPES[String(input.type)];
    if (!ext) fail("Use a JPEG, WebP or PNG photo.", 400, "photo_type");
    const data = String(input.data || "");
    if (!data || data.length > MAX_BASE64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) fail("That photo is too large or isn't an image.", 400, "photo_too_large");
    const backend = backendOf(context);
    if (!readSettings(await loadSettings(backend)).photos) fail("Photos are off for this store's reviews.", 403);

    const uploads = appPath(context, "photo-uploads");
    const hash = await ipHash(context);
    if (hash) {
      const recent = await backend.get<{ count: number }>(uploads, {
        where: { ip_hash: hash, date_created: { $gt: new Date(Date.now() - 3_600_000).toISOString() } },
        limit: 1,
        fields: "id",
      });
      if ((recent?.count ?? 0) >= PER_HOUR) fail("You've added a lot of photos in the last hour. Please try again later.", 429, "too_many_photos");
    }

    const file = await backend.post<Record<string, any>>("/:files", {
      filename: `review-photo.${ext}`,
      content_type: input.type,
      data: { $binary: data, $type: "00" },
    });
    if (!file?.id) fail("That photo couldn't be saved. Please try another.", 500, "photo_save_failed");
    const ticket = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
    await backend.post(uploads, { file_id: file.id, ticket_hash: await sha256(ticket), ip_hash: hash });
    return json({ id: file.id, ticket });
  });
}

// The Photo gallery block: shoppers' photos from published reviews, newest first, each with its review and product.
// On a product page (product=…) only that product's. Empty when the store turned review photos off.
export function GET(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const backend = backendOf(context);
    const url = new URL(request.url);
    const limit = Math.min(24, Math.max(3, Number(url.searchParams.get("limit")) || 12));
    const locale = url.searchParams.get("locale");
    const ref = url.searchParams.get("product");
    const [raw, ownLocale, product] = await Promise.all([loadSettings(backend), storeLocale(backend, context.storeId), ref ? findProduct(backend, context, ref) : null]);
    const { lang, text } = storefrontText(await withTranslations(backend, context.appId, raw, locale, ownLocale), locale, ownLocale);
    const photos: { url: string; review: ReturnType<typeof publicReview> & { product: { name: string; slug: string } | null } }[] = [];
    if (readSettings(raw).photos && (!ref || product)) {
      const result = await backend.get<{ results: Review[] }>(appPath(context, "reviews"), {
        where: published({ "photos.0.file": { $exists: true }, ...(product ? { product_id: product.id } : {}) }),
        sort: "date_published desc",
        fields: `${PUBLIC_FIELDS},product_id`,
        expand: "product",
        limit: limit,
      });
      for (const r of result?.results ?? []) {
        // Reviews of products that aren't on the storefront stay off it
        if ((r.product as { active?: boolean } | undefined)?.active === false) continue;
        const review = { ...publicReview(r), product: r.product ? { name: r.product.name ?? "", slug: r.product.slug ?? "" } : null };
        for (const p of review.photos) if (photos.length < limit) photos.push({ url: p.url, review });
      }
    }
    return json({ photos, lang, text }, 200, "public, max-age=300");
  });
}
