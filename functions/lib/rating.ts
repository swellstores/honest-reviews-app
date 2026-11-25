// A product's rating from its published reviews: the average (one decimal), the count and the count per star.
// Wave and other storefronts read these product fields ($app.honest_reviews.rating, review_count, rating_counts).
export interface ProductRating {
  rating: number;
  review_count: number;
  rating_counts: Record<'1' | '2' | '3' | '4' | '5', number>;
}

export function summarize(ratings: number[]): ProductRating {
  const counts = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
  let total = 0;
  let n = 0;
  for (const r of ratings) {
    if (!Number.isInteger(r) || r < 1 || r > 5) continue;
    counts[String(r) as keyof typeof counts] += 1;
    total += r;
    n += 1;
  }
  return { rating: n ? Math.round((total / n) * 10) / 10 : 0, review_count: n, rating_counts: counts };
}

async function readRatings(req: SwellRequest, productId: string): Promise<number[]> {
  const ratings: number[] = [];
  for (let page = 1; page <= 50; page++) {
    const result = await req.swell.get('/reviews', {
      where: { product_id: productId, published: true },
      fields: 'rating',
      limit: 1000,
      page,
    });
    const list = result?.results ?? [];
    for (const r of list) ratings.push(r.rating);
    if (list.length < 1000) break;
  }
  return ratings;
}

// Reads every published review's stars for the product and writes the summary onto the product. Many reviews of one
// product can change at once (a bulk publish), each starting this; reading again until two reads agree keeps a run
// that read early from writing an old summary last.
export async function updateProductRating(req: SwellRequest, productId: string): Promise<ProductRating> {
  let summary = summarize(await readRatings(req, productId));
  for (let tries = 0; tries < 3; tries++) {
    const again = summarize(await readRatings(req, productId));
    if (JSON.stringify(again) === JSON.stringify(summary)) break;
    summary = again;
  }
  await req.swell.put(`/products/${productId}`, {
    $app: { [req.appId as string]: { rating: summary.rating, review_count: summary.review_count, rating_counts: { $set: summary.rating_counts } } },
  });
  return summary;
}
