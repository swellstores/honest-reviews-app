import { feedXml, reviewXml } from "@/lib/google-feed";
import { published, type Review } from "@/lib/reviews";
import { loadSettings, storeLocale } from "@/lib/settings";
import { appPath, backendOf, handle, storefrontContext } from "@/lib/swell";
import { storefrontText } from "@/lib/text";

const PAGE = 1000;
const MAX_PAGES = 50; // 50,000 reviews, newest first

interface FeedProduct {
  id: string;
  name?: string;
  slug?: string;
  sku?: string;
  active?: boolean;
}

// The store's published reviews as a Google product reviews feed. A merchant adds this address to Google Merchant
// Center as its product reviews feed, which Google reads on a schedule. Product links use the storefront the feed is
// read through, in the store's own language. Public, like the reviews themselves.
export function GET(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const backend = backendOf(context);
    const base = `https://${context.storefrontHost || new URL(request.url).host}`;

    const reviews: Review[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await backend.get<{ results: Review[] }>(appPath(context, "reviews"), {
        where: published(),
        sort: "date_published desc",
        fields: "id,rating,title,body,name,date_published,date_created,photos,product_id",
        limit: PAGE,
        page,
      });
      const list = result?.results ?? [];
      reviews.push(...list);
      if (list.length < PAGE) break;
    }

    const ids = [...new Set(reviews.map((r) => r.product_id).filter(Boolean))] as string[];
    const products = new Map<string, FeedProduct>();
    for (let i = 0; i < ids.length; i += 100) {
      const result = await backend.get<{ results: FeedProduct[] }>("/products", {
        where: { id: { $in: ids.slice(i, i + 100) } },
        fields: "id,name,slug,sku,active",
        limit: 100,
      });
      for (const p of result?.results ?? []) products.set(p.id, p);
    }

    const [raw, ownLocale, details] = await Promise.all([
      loadSettings(backend),
      storeLocale(backend, context.storeId),
      backend.get<{ name?: string } | null>("/:details", { fields: "name" }).catch(() => null),
    ]);
    const anonymous = storefrontText(raw, null, ownLocale).text.anonymous_name;

    const entries: string[] = [];
    for (const r of reviews) {
      const product = products.get(r.product_id as string);
      // Reviews of products that aren't on the storefront stay out, as on the storefront
      if (!product?.slug || product.active === false || !r.body) continue;
      entries.push(
        reviewXml(
          {
            id: r.id,
            rating: r.rating,
            title: r.title,
            body: r.body,
            name: r.name && r.name !== "A shopper" ? r.name : undefined,
            date: r.date_published || r.date_created || new Date().toISOString(),
            photos: (r.photos || []).filter((p) => !p.hidden && p.file?.url).map((p) => p.file!.url!),
            product: { name: product.name || product.slug, url: `${base}/products/${encodeURIComponent(product.slug)}`, sku: product.sku || undefined },
          },
          anonymous,
        ),
      );
    }

    return new Response(feedXml(details?.name || "Store", entries), {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
    });
  });
}
