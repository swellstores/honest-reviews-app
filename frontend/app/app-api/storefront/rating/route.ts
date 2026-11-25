import { findProduct } from "@/lib/reviews";
import { backendOf, handle, json, storefrontContext } from "@/lib/swell";

// The Star rating block's data: just the product's average and count, from its rating fields. The same for every
// shopper, so browsers may keep it a minute.
export function GET(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const product = await findProduct(backendOf(context), context, new URL(request.url).searchParams.get("product") || "");
    if (!product) return json({ error: "Product not found" }, 404);
    return json({ rating: product.rating, count: product.count }, 200, "public, max-age=60");
  });
}
