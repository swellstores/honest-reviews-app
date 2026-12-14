import { storefrontText } from '../frontend/lib/text';

// The "reviews" storefront data source: a product's 10 newest published reviews, which Wave gives search engines as
// the product page's Review entries. A review without a name gets the "Reviewer who gave no name" text in the page's
// language, from the app's Storefront text, so every entry has an author. Public, like the reviews themselves.
export const config: SwellConfig = {
  description: "Storefront data: a product's newest published reviews, for search engines",
  route: { public: true, methods: ['post'] },
};

const ID = /^[a-f0-9]{24}$/;
const CODE = /^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8}){0,2}$/;
const language = (code: string) => code.toLowerCase().split(/[-_]/)[0];

export async function post(req: SwellRequest) {
  const body = (typeof req.body === 'object' && req.body ? req.body : {}) as SwellData;
  const productId = String(body.page?.product_id ?? '');
  if (!ID.test(productId)) return [];
  const locale = typeof body.locale === 'string' && CODE.test(body.locale) ? body.locale : null;

  const [list, raw, details] = await Promise.all([
    req.swell.get('/reviews', {
      where: { product_id: productId, published: true },
      fields: 'rating, title, body, name, date_published, verified_buyer',
      sort: 'date_published desc',
      limit: 10,
    }),
    req.swell.settings().catch(() => ({})),
    req.swell.get('/:details', { fields: 'locale' }).catch(() => null),
  ]);
  const own = typeof details?.locale === 'string' ? details.locale : 'en';
  // Translations come only from a read in the page's language, filled with the store's own text where there is none
  let settings: SwellData = raw ?? {};
  if (locale && language(locale) !== language(own)) {
    const localized = await req.swell.get(`/settings/${req.appId}`, { $locale: locale, fields: 'labels' }).catch(() => null);
    const value = localized?.labels?.anonymous_name;
    if (typeof value === 'string' && value !== settings?.labels?.anonymous_name) {
      settings = { ...settings, $locale: { [locale]: { labels: { anonymous_name: value } } } };
    }
  }
  const anonymous = storefrontText(settings, locale, own).text.anonymous_name;

  return (list?.results ?? []).map((r: SwellData) => ({
    rating: r.rating,
    title: r.title || '',
    body: r.body,
    // Reviews from before kept English stand-ins in the name
    name: r.name && r.name !== 'A shopper' && r.name !== 'Former customer' ? r.name : anonymous,
    date_published: r.date_published,
    verified_buyer: Boolean(r.verified_buyer),
  }));
}
