import { useEffect, useState } from 'preact/hooks';
import type { ComponentProps } from '@swell/apps-sdk/components';
import { Btn, call, Failed, MUTED, ReviewRow, Stars, useReviews, Waiting } from './shared/reviews';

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
  const [changes, setChanges] = useState(0);
  const query = id ? `product=${id}&limit=${limit}${status === 'all' ? '' : `&status=${status}`}` : null;
  const { rows, count, error, reload } = useReviews(fetch, query);

  useEffect(() => {
    if (id) call<{ product: typeof product }>(fetch, `/products/${id}`).then((d) => setProduct(d.product), () => setProduct(null));
  }, [fetch, id, changes]);

  if (!id) return <swell-text>Save the product to see its reviews.</swell-text>;

  return (
    <div style={{ display: 'grid', gap: '12px', fontFamily: 'var(--swell-font-family, system-ui, sans-serif)' }}>
      {product && (
        <div style={{ display: 'grid', gap: '2px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <swell-text type="strong" style={{ fontSize: '22px', lineHeight: 1.2 }}>
              {product.count ? product.rating.toFixed(1) : '–'}
            </swell-text>
            <Stars rating={product.rating} />
            <swell-text>
              {product.count.toLocaleString('en-US')} published {product.count === 1 ? 'review' : 'reviews'}
            </swell-text>
          </div>
          {!!product.count && (
            <swell-text type="caption" style={MUTED}>
              {[5, 4, 3, 2, 1].map((s) => `${s} ${s === 1 ? 'star' : 'stars'}: ${(product.counts[s] || 0).toLocaleString('en-US')}`).join(' · ')}
            </swell-text>
          )}
        </div>
      )}
      <swell-tabs value={status} aria-label="Review status" onchange={(e: Event) => setStatus((e.currentTarget as HTMLElement & { value: string }).value)}>
        {TABS.map((t) => (
          <swell-tab key={t.value} value={t.value} label={t.label} />
        ))}
      </swell-tabs>
      {error && <Failed error={error} retry={reload} />}
      {message && <swell-status type="success">{message}</swell-status>}
      {!rows && !error && <Waiting />}
      {rows && !rows.length && <swell-text style={MUTED}>{status === 'all' ? 'No reviews yet.' : `No ${TABS.find((t) => t.value === status)!.label.toLowerCase()} reviews.`}</swell-text>}
      {rows && !!rows.length && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {rows.map((r) => (
            <ReviewRow
              key={r.id}
              row={r}
              fetchFn={fetch}
              onChanged={(m) => {
                setMessage(m);
                setChanges(changes + 1);
                reload();
              }}
            />
          ))}
        </ul>
      )}
      {rows && count > rows.length && (
        <div>
          <Btn size="small" variant="secondary" onClick={() => setLimit(limit + 10)}>
            Show more ({(count - rows.length).toLocaleString('en-US')} more)
          </Btn>
        </div>
      )}
    </div>
  );
}
