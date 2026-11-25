import { useEffect, useState } from 'preact/hooks';
import type { ComponentProps } from '@swell/apps-sdk/components';
import { Btn, call, ReviewRow, Stars, useReviews } from './shared/reviews';

// The Reviews tab on a product's page in the dashboard: the product's rating, and its reviews to publish, hide,
// feature or answer without leaving the product.
export const config = {
  description: "A product's rating and reviews, in its Reviews tab",
  ui: true,
};

interface Context {
  record?: { id?: string };
}

const TABS = [
  { value: 'submitted', label: 'Pending' },
  { value: 'approved', label: 'Published' },
  { value: 'rejected', label: 'Hidden' },
  { value: 'all', label: 'All' },
];

export default function ProductReviews({ context, fetch }: ComponentProps<unknown, Context>) {
  const id = context?.record?.id;
  const [status, setStatus] = useState('all');
  const [limit, setLimit] = useState(10);
  const [product, setProduct] = useState<{ rating: number; count: number; counts: Record<string, number> } | null>(null);
  const [message, setMessage] = useState('');
  const query = id ? `product=${id}&limit=${limit}${status === 'all' ? '' : `&status=${status}`}` : null;
  const { rows, count, error, reload } = useReviews(fetch, query);

  useEffect(() => {
    if (id) call<{ product: typeof product }>(fetch, `/products/${id}`).then((d) => setProduct(d.product), () => setProduct(null));
  }, [fetch, id, message]);

  if (!id) return <swell-text>Save the product to see its reviews.</swell-text>;

  return (
    <div style={{ display: 'grid', gap: '12px', fontFamily: 'var(--swell-font-family, system-ui, sans-serif)' }}>
      {product && (
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
          <swell-text type="title">{product.count ? product.rating.toFixed(1) : '–'}</swell-text>
          <div style={{ display: 'grid' }}>
            <Stars rating={product.rating} />
            <swell-text type="caption">
              {product.count} published {product.count === 1 ? 'review' : 'reviews'}
              {product.count ? ` · ${[5, 4, 3, 2, 1].map((s) => `${s}★ ${product.counts[s] || 0}`).join(' · ')}` : ''}
            </swell-text>
          </div>
        </div>
      )}
      <swell-tabs value={status} aria-label="Review status" onchange={(e: Event) => setStatus((e.currentTarget as HTMLElement & { value: string }).value)}>
        {TABS.map((t) => (
          <swell-tab key={t.value} value={t.value} label={t.label} />
        ))}
      </swell-tabs>
      {error && <swell-status type="danger">{error}</swell-status>}
      {message && <swell-status type="success">{message}</swell-status>}
      {!rows && !error && <swell-skeleton />}
      {rows && !rows.length && <swell-text type="caption">No reviews here yet.</swell-text>}
      {rows && !!rows.length && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {rows.map((r) => (
            <ReviewRow
              key={r.id}
              row={r}
              fetchFn={fetch}
              onChanged={(m) => {
                setMessage(m);
                reload();
              }}
            />
          ))}
        </ul>
      )}
      {rows && count > rows.length && (
        <div>
          <Btn size="small" variant="secondary" appearance="outline" onClick={() => setLimit(limit + 10)}>
            Show more ({count - rows.length} more)
          </Btn>
        </div>
      )}
    </div>
  );
}
