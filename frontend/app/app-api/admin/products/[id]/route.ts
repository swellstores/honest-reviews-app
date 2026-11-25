import { findProduct } from "@/lib/reviews";
import { adminContext, backendOf, fail, handle, json } from "@/lib/swell";

// A product's rating, for its Reviews tab in the dashboard
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { context } = await adminContext(request);
    const { id } = await params;
    const product = await findProduct(backendOf(context), context, id);
    if (!product) fail("Unknown product", 404);
    return json({ product });
  });
}
