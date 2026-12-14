import { dueForSummary, summaryPrompt, parseSummaries } from '../frontend/lib/summary';

export const config: SwellConfig = {
  description: "Summarizes products' reviews with AI, when the store turned AI summaries on",
  cron: { schedule: '*/10 * * * *' },
};

const MODEL = 'claude-haiku-5-5';
const PER_RUN = 3; // the gateway lets an app run 4 calls at once
const BUDGET_MS = 8500; // functions stop at 10 s

// Writes a summary for up to three products whose published reviews changed enough since their last one, through the
// store's AI gateway (charged to the store's AI credits). Each summary is written in every language of the store.
export default async function (req: SwellRequest) {
  const settings = await req.swell.settings();
  if (!settings?.ai_summaries?.enabled || !req.accessToken) return;
  const gateway = new URL('/ai/', req.store.admin_url);
  const status = await fetch(new URL('openai/v1/status', gateway), { headers: { Authorization: `Bearer ${req.accessToken}` } })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  if (!status?.can_spend) return;

  const app = req.appId as string;
  const due: SwellData[] = [];
  for (let page = 1; page <= 20 && due.length < PER_RUN; page++) {
    const result = await req.swell.get('/products', {
      where: { [`$app.${app}.review_count`]: { $gte: 3 }, active: true },
      fields: `id,name,$app.${app}.review_count,$app.${app}.summary.count`,
      sort: `$app.${app}.review_count desc`,
      limit: 500,
      page,
    });
    const list: SwellData[] = result?.results ?? [];
    for (const p of list) if (due.length < PER_RUN && dueForSummary(p.$app?.[app]?.review_count, p.$app?.[app]?.summary?.count)) due.push(p);
    if (list.length < 500) break;
  }
  if (!due.length) return;

  const details = await req.swell.get('/:details', { fields: 'locale,locales' }).catch(() => null);
  const locales = [details?.locale, ...(details?.locales ?? []).map((l: SwellData) => l?.code)].filter((c, i, all) => typeof c === 'string' && c && all.indexOf(c) === i).slice(0, 8) as string[];
  if (!locales.length) locales.push('en');

  const signal = AbortSignal.timeout(BUDGET_MS);
  await Promise.all(
    due.map(async (product) => {
      const result = await req.swell.get('/reviews', {
        where: { product_id: product.id, published: true },
        fields: 'rating,title,body',
        sort: 'date_published desc',
        limit: 60,
      });
      const reviews = (result?.results ?? []) as { rating: number; title?: string; body?: string }[];
      const count = product.$app?.[app]?.review_count ?? reviews.length;
      const prompt = summaryPrompt(product.name || '', reviews, locales);
      const res = await fetch(new URL('anthropic/v1/messages', gateway), {
        method: 'POST',
        headers: { 'x-api-key': req.accessToken as string, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, max_tokens: 400 + 250 * locales.length, system: prompt.system, messages: [{ role: 'user', content: prompt.user }] }),
        signal,
      }).catch((error) => {
        console.warn('Summary call failed', product.id, String(error));
        return null;
      });
      if (!res) return;
      if (!res.ok) {
        console.warn('Summary refused', product.id, res.status, (await res.text().catch(() => '')).slice(0, 300));
        return;
      }
      const message = await res.json().catch(() => null);
      const text = parseSummaries(
        (message?.content ?? []).filter((b: SwellData) => b?.type === 'text').map((b: SwellData) => b.text).join(''),
        locales,
      );
      if (!text) {
        console.warn('Summary unreadable', product.id);
        return;
      }
      await req.swell.put(`/products/${product.id}`, {
        $app: { [app]: { summary: { $set: { text, count, date: new Date().toISOString() } } } },
      });
    }),
  );
}
