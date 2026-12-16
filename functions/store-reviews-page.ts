import { storefrontText } from '../frontend/lib/text';

// The store's reviews page (/reviews, an app page in every Wave theme): the store's rating across all products and its
// newest published reviews, each linking to its product. Rendered on the server, so search engines read it too. Public,
// like the reviews themselves.
export const config: SwellConfig = {
  description: "Storefront data: the store's reviews page, with its newest published reviews",
  route: { public: true, methods: ['post'] },
};

const CODE = /^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8}){0,2}$/;
const language = (code: string) => code.toLowerCase().split(/[-_]/)[0];
const STAND_INS = new Set(['A shopper', 'Former customer']);
const SHOWN = 48;

export async function post(req: SwellRequest) {
  const body = (typeof req.body === 'object' && req.body ? req.body : {}) as SwellData;
  const locale = typeof body.locale === 'string' && CODE.test(body.locale) ? body.locale : null;
  const app = req.appId as string;

  const [list, raw, details, ...byStar] = await Promise.all([
    req.swell.get('/reviews', {
      where: { published: true },
      fields: 'rating, title, body, name, product_id, verified_buyer',
      sort: 'date_published desc',
      limit: SHOWN * 2,
    }),
    req.swell.settings().catch(() => ({})),
    req.swell.get('/:details', { fields: 'locale,name' }).catch(() => null),
    ...[1, 2, 3, 4, 5].map((n) => req.swell.get('/reviews', { where: { published: true, rating: n }, limit: 1, fields: 'id' }).then((r: SwellData) => r?.count ?? 0)),
  ]);
  const own = typeof details?.locale === 'string' ? details.locale : 'en';

  // The merchant's translations come from a read in the page's language, filled with their own text where there is none
  let settings: SwellData = raw ?? {};
  if (locale && language(locale) !== language(own)) {
    const localized = await req.swell.get(`/settings/${app}`, { $locale: locale, fields: 'text,labels' }).catch(() => null);
    const changed: SwellData = {};
    for (const group of ['text', 'labels']) {
      for (const [key, value] of Object.entries(localized?.[group] ?? {})) {
        if (typeof value === 'string' && value !== settings?.[group]?.[key]) (changed[group] ??= {})[key] = value;
      }
    }
    if (Object.keys(changed).length) settings = { ...settings, $locale: { [locale]: changed } };
  }
  const { lang, text } = storefrontText(settings, locale, own);

  // Products in the list: only active ones with an address are shown
  const reviews: SwellData[] = list?.results ?? [];
  const ids = [...new Set(reviews.map((r) => r.product_id).filter(Boolean))];
  const products = new Map<string, SwellData>();
  if (ids.length) {
    const found = await req.swell.get('/products', { where: { id: { $in: ids } }, fields: 'id,name,slug,active,images', limit: ids.length, ...(locale ? { $locale: locale } : {}) });
    for (const p of found?.results ?? []) if (p.active !== false && p.slug) products.set(p.id, p);
  }
  // A page in another language than the store's links to products in the same language (/es/products/…)
  const prefix = locale && language(locale) !== language(own) ? `/${locale}` : '';

  const count = byStar.reduce((sum: number, n: number) => sum + n, 0);
  const average = count ? Math.round((byStar.reduce((sum: number, n: number, i: number) => sum + n * (i + 1), 0) / count) * 10) / 10 : 0;
  const number = (n: number, digits = 0) => new Intl.NumberFormat(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  const plural = new Intl.PluralRules(lang).select(count);
  const ratingLine = count
    ? String(text[`store_rating_${plural}` as keyof typeof text] ?? text.store_rating_other)
        .replace('{rating}', number(average, 1))
        .replace('{count}', number(count))
    : text.no_reviews;

  const items = [];
  for (const r of reviews) {
    const p = products.get(r.product_id);
    if (!p || items.length >= SHOWN) continue;
    const name = r.name && !STAND_INS.has(r.name) ? r.name : text.anonymous_name;
    const words = String(r.body || '').replace(/\s+/g, ' ').trim();
    const excerpt = words.length > 280 ? `${words.slice(0, 277).trim()}…` : words;
    const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
    items.push({
      title: r.title || p.name,
      text: `${stars} “${excerpt}” — ${name}${r.verified_buyer ? ` · ✓ ${text.verified}` : ''} · ${p.name}`,
      url: `${prefix}/products/${encodeURIComponent(p.slug)}`,
      image: p.images?.[0]?.file?.url || undefined,
    });
  }

  const title = text.heading;
  return {
    title,
    body: `<p>${escape(ratingLine)}</p>`,
    items,
    seo: { title: details?.name ? `${title} · ${details.name}` : title, description: ratingLine },
  };
}

function escape(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
