import { loadSettings, storeLocale, withTranslations } from "@/lib/settings";
import { storefrontText } from "@/lib/text";
import { publicReview, published, PUBLIC_FIELDS, type Review } from "@/lib/reviews";
import { appPath, backendOf, handle, json, storefrontContext } from "@/lib/swell";

// The Featured reviews block: the store's rating across all products, and reviews the store featured, topped up with
// the newest reviews of at least `min` stars. Each with its product's name and address.
export function GET(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const backend = backendOf(context);
    const url = new URL(request.url);
    const limit = Math.min(12, Math.max(1, Number(url.searchParams.get("limit")) || 6));
    const min = Math.min(5, Math.max(1, Number(url.searchParams.get("min")) || 4));
    const reviews = appPath(context, "reviews");
    const fields = `${PUBLIC_FIELDS},product_id`;
    const expand = "product";

    const [raw, ownLocale, totals, featured] = await Promise.all([
      loadSettings(backend),
      storeLocale(backend, context.storeId),
      backend.get<Record<string, any> | null>(`${reviews}/:group`, { where: published(), count: { $sum: 1 }, total: { $sum: "rating" } }),
      backend.get<{ results: Review[] }>(reviews, { where: published({ featured: true }), sort: "date_published desc", limit, fields, expand }),
    ]);
    let list = featured?.results ?? [];
    if (list.length < limit) {
      const more = await backend.get<{ results: Review[] }>(reviews, {
        where: published({ featured: { $ne: true }, rating: { $gte: min } }),
        sort: "date_published desc",
        limit: limit - list.length,
        fields,
        expand,
      });
      list = list.concat(more?.results ?? []);
    }
    // Reviews of products that aren't on the storefront stay off it
    list = list.filter((r) => (r.product as { active?: boolean } | undefined)?.active !== false);
    const count = Number(totals?.count) || 0;
    const locale = url.searchParams.get("locale");
    const translated = await withTranslations(backend, context.appId, raw, locale, ownLocale);
    return json(
      {
        store: { rating: count ? Math.round((Number(totals?.total) / count) * 10) / 10 : 0, count },
        reviews: list.map((r) => ({ ...publicReview(r), product: r.product ? { name: r.product.name ?? "", slug: r.product.slug ?? "" } : null })),
        ...storefrontText(translated, locale, ownLocale),
      },
      200,
      "public, max-age=300",
    );
  });
}
