// Builds one review request for a fulfilled order: its products, a token that proves the buyer in review links, and
// the date it's due. Used when an order is fulfilled, and by the "Ask recent buyers" backfill (now = true).
export async function queueRequest(req: SwellRequest, orderId: string, { now = false } = {}): Promise<'queued' | 'off' | 'exists' | 'nothing'> {
  const settings = await req.swell.settings();
  if (!settings?.requests?.enabled) return 'off';

  const order = await req.swell.get(`/orders/${orderId}`, {
    fields: 'id, account_id, billing, items, channel, delivered, canceled',
    expand: ['items.product', 'account'],
  });
  if (!order?.delivered || order.canceled) return 'nothing';
  const existing = await req.swell.get('/review-requests/:last', { order_id: order.id, fields: 'id' });
  if (existing) return 'exists';

  const email = order.account?.email;
  if (!email) return 'nothing';

  const base = await storeUrl(req, settings, order);
  const token = randomToken();
  const seen = new Set<string>();
  const items = [];
  for (const item of order.items ?? []) {
    const product = item.product;
    if (!item.product_id || seen.has(item.product_id) || !product?.slug) continue;
    seen.add(item.product_id);
    items.push({
      product_id: item.product_id,
      name: product.name,
      image_url: product.images?.[0]?.file?.url ?? '',
      url: `${base}/products/${encodeURIComponent(product.slug)}?review=${token}#write-review`,
    });
  }
  if (!items.length) return 'nothing';

  const days = now ? 0 : Number.isFinite(settings.requests.days) ? settings.requests.days : 7;
  await req.swell.post('/review-requests', {
    order_id: order.id,
    account_id: order.account_id,
    email,
    first_name: order.account?.first_name || order.billing?.first_name || '',
    token,
    items,
    unsubscribe_url: `${base}/.swell/apps/${req.appId}/unsubscribe?t=${token}`,
    status: 'scheduled',
    date_scheduled: new Date(Date.now() + days * 86_400_000).toISOString(),
  });
  return 'queued';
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
