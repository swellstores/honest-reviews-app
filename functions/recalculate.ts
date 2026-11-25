import { updateProductRating } from './lib/rating';

// "Update ratings and older reviews" in the app's settings. For a store that ran Honest Reviews 1, whose reviews lack
// the fields 2.0 shows them by, and for any rating that looks wrong. Each run handles a batch and says what's left.
export const config = {
  description: 'Brings older reviews up to date and recalculates every product rating',
  action: {},
  timeout: 10000,
} as unknown as SwellConfig;

export default async function (req: SwellRequest) {
  // Stop well inside the function's 10 seconds; a Worker keeps module state between runs, so time this run only
  const started = Date.now();
  const time = () => Date.now() - started < 8000;
  let updated = 0;
  while (time()) {
    const result = await req.swell.get('/reviews', {
      where: { published: { $exists: false } },
      fields: 'id, status, deleted, name, account_id, date_published, date_created',
      limit: 50,
    });
    const list = result?.results ?? [];
    if (!list.length) break;
    await Promise.all(
      list.map((r: SwellData) => {
        const live = r.status === 'approved' && r.deleted !== true;
        return req.swell.put(`/reviews/${r.id}`, {
          published: live,
          deleted: r.deleted === true,
          name: r.name || 'A shopper',
          email_confirmed: Boolean(r.account_id),
          ...(live && !r.date_published ? { date_published: r.date_created } : {}),
        });
      }),
    );
    updated += list.length;
  }
  if (!time()) return { message: `Updated ${updated} older reviews. Run it again to finish.` };

  const products = new Set<string>();
  for (let page = 1; page <= 20 && time(); page++) {
    const result = await req.swell.get('/reviews', { fields: 'product_id', limit: 1000, page });
    const list = result?.results ?? [];
    for (const r of list) if (r.product_id) products.add(r.product_id);
    if (list.length < 1000) break;
  }
  let rated = 0;
  for (const id of products) {
    if (!time()) return { message: `Updated ${updated} reviews and ${rated} of ${products.size} product ratings. Run it again to finish.` };
    await updateProductRating(req, id);
    rated++;
  }
  return { message: `Done: ${updated} older reviews updated, ${rated} product ratings recalculated.` };
}
