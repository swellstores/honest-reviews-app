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

  // Product ratings, in id order, carrying on after the product the last unfinished run reached (kept in the app's
  // settings record), so a large store finishes in a few runs instead of redoing the first products every time
  const settingsPath = `/settings/${req.appId}`;
  const saved = await req.swell.get(settingsPath).catch(() => null);
  const after: string | null = saved?.progress?.recalculate_after ?? null;
  const ids = new Set<string>();
  for (let page = 1; time(); page++) {
    const result = await req.swell.get('/reviews', { fields: 'product_id', limit: 1000, page });
    const list = result?.results ?? [];
    for (const r of list) if (r.product_id) ids.add(String(r.product_id));
    if (list.length < 1000) break;
  }
  const products = [...ids].sort();
  const todo = after ? products.filter((id) => id > after) : products;
  let rated = 0;
  for (let i = 0; i < todo.length; i += 5) {
    if (!time()) {
      await req.swell.put(settingsPath, { progress: { recalculate_after: todo[i - 1] ?? after } }).catch(() => null);
      const left = todo.length - rated;
      return { message: `Updated ${updated} reviews and ${rated} product ratings; ${left} to go. Run it again to carry on.` };
    }
    const batch = todo.slice(i, i + 5);
    await Promise.all(batch.map((id) => updateProductRating(req, id)));
    rated += batch.length;
  }
  if (after) await req.swell.put(settingsPath, { progress: { recalculate_after: null } }).catch(() => null);
  return { message: `Done: ${updated} older reviews updated, ${rated} product ratings recalculated.` };
}
