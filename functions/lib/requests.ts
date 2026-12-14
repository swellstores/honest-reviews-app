// Builds one review request for a fulfilled order: its products, a token that proves the buyer in review links, and
// the date it's due. Used when an order is fulfilled, and by the "Ask recent buyers" backfill (now = true).
export async function queueRequest(req: SwellRequest, orderId: string, { now = false } = {}): Promise<'queued' | 'off' | 'exists' | 'nothing'> {
  const settings = await req.swell.settings();
  if (!settings?.requests?.enabled) return 'off';

  const order = await req.swell.get(`/orders/${orderId}`, {
    fields: 'id, account_id, billing, items, channel, delivered, canceled, display_locale',
    expand: ['items.product', 'account'],
  });
  if (!order?.delivered || order.canceled) return 'nothing';
  const existing = await req.swell.get('/review-requests/:last', { order_id: order.id, fields: 'id' });
  if (existing) return 'exists';

  const email = order.account?.email;
  if (!email) return 'nothing';

  const base = await storeUrl(req, settings, order);
  const language = await buyerLanguage(req, order.display_locale, order.account?.locale);
  const names = await productNames(req, order, language);
  const token = randomToken();
  const seen = new Set<string>();
  const items = [];
  for (const item of order.items ?? []) {
    const product = item.product;
    if (!item.product_id || seen.has(item.product_id) || !product?.slug) continue;
    seen.add(item.product_id);
    items.push({
      product_id: item.product_id,
      name: names.get(item.product_id) || product.name,
      image_url: product.images?.[0]?.file?.url ?? '',
      url: `${base}${language.prefix}/products/${encodeURIComponent(product.slug)}?review=${token}#write-review`,
    });
  }
  if (!items.length) return 'nothing';

  const days = now ? 0 : Number.isFinite(settings.requests.days) ? settings.requests.days : 7;
  await req.swell.post('/review-requests', {
    order_id: order.id,
    account_id: order.account_id,
    email,
    first_name: order.account?.first_name || order.billing?.first_name || '',
    // The emails are sent in this language
    locale: language.lang,
    token,
    items,
    unsubscribe_url: `${base}/.swell/apps/${req.appId}/unsubscribe?t=${token}`,
    status: 'scheduled',
    date_scheduled: new Date(Date.now() + days * 86_400_000).toISOString(),
  });
  return 'queued';
}

// The buyer's language: the one they checked out in, else their account's, when the store has it; else the store's
// own. lang is the short code the emails are translated by ("es"); prefix is the store language's address prefix
// ("/es"), none for the store's own language.
async function buyerLanguage(req: SwellRequest, ...asked: unknown[]): Promise<{ code: string | null; lang: string; prefix: string }> {
  const details = await req.swell.get('/:details', { fields: 'locale, locales' }).catch(() => null);
  const own = String(details?.locale || 'en');
  const codes: string[] = (details?.locales ?? []).map((l: SwellData) => String(l?.code || '')).filter(Boolean);
  const short = (code: string) => code.toLowerCase().split(/[-_]/)[0];
  for (const value of asked) {
    if (typeof value !== 'string' || !value) continue;
    const code = codes.find((c) => c.toLowerCase() === value.toLowerCase()) ?? codes.find((c) => short(c) === short(value));
    if (!code) continue;
    const isOwn = code.toLowerCase() === own.toLowerCase();
    return { code: isOwn ? null : code, lang: short(code), prefix: isOwn ? '' : `/${code.toLowerCase().replace(/_/g, '-')}` };
  }
  return { code: null, lang: short(own), prefix: '' };
}

// The order's product names in the buyer's language, when it isn't the store's own
async function productNames(req: SwellRequest, order: SwellData, language: { code: string | null }): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const ids = [...new Set((order.items ?? []).map((i: SwellData) => i.product_id).filter(Boolean))];
  if (!language.code || !ids.length) return names;
  const found = await req.swell
    .get('/products', { where: { id: { $in: ids } }, fields: 'name', limit: 100, $locale: language.code })
    .catch(() => null);
  for (const p of found?.results ?? []) if (p?.name) names.set(String(p.id), String(p.name));
  return names;
}

// The merchant's own address when set, else the storefront the order came from, else the store's.
async function storeUrl(req: SwellRequest, settings: SwellSettings, order: SwellData): Promise<string> {
  const own = String(settings.requests?.store_url || '').trim().replace(/\/+$/, '');
  if (/^https:\/\/[^/]+$/.test(own)) return own;
  const storefrontId = order.channel?.storefront_id;
  if (storefrontId) {
    const storefront = await req.swell.get(`/:storefronts/${storefrontId}`, { fields: 'slug' }).catch(() => null);
    if (storefront?.slug) return `https://${storefront.slug}.swell.store`;
  }
  return String(req.store.url || '').replace(/\/+$/, '');
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
