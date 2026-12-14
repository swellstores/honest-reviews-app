import { findProduct } from "@/lib/reviews";
import { loadSettings, storeLocale, withTranslations } from "@/lib/settings";
import { backendOf, handle, json, storefrontContext } from "@/lib/swell";
import { storefrontText, type TextKey } from "@/lib/text";

// What the Star rating block says, besides the numbers
const STAR_TEXT: TextKey[] = ["rated", "review_count_one", "review_count_other", "be_first", "no_reviews", "read_reviews"];

// The Star rating block's data: the product's average and count, from its rating fields, and its few words in the
// shopper's language. The same for every shopper, so browsers may keep it a minute.
export function GET(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const backend = backendOf(context);
    const url = new URL(request.url);
    const [product, raw, ownLocale] = await Promise.all([
      findProduct(backend, context, url.searchParams.get("product") || ""),
      loadSettings(backend),
      storeLocale(backend, context.storeId),
    ]);
    if (!product) return json({ error: "Product not found" }, 404);
    const locale = url.searchParams.get("locale");
    const { lang, text } = storefrontText(await withTranslations(backend, context.appId, raw, locale, ownLocale), locale, ownLocale);
    return json(
      { rating: product.rating, count: product.count, lang, text: Object.fromEntries(STAR_TEXT.map((key) => [key, text[key]])) },
      200,
      "public, max-age=60",
    );
  });
}
