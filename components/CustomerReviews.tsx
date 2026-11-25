import { useState } from 'preact/hooks';
import type { ComponentProps } from '@swell/apps-sdk/components';
import { Btn, call, ReviewRow, useReviews } from './shared/reviews';

// The Reviews tab on a customer's page in the dashboard: everything they reviewed, and a way to anonymize their
// reviews for a privacy request.
export const config = {
  description: "A customer's reviews, in their Reviews tab",
  ui: true,
};

interface Context {
  record?: { id?: string };
}

export default function CustomerReviews({ context, fetch }: ComponentProps<unknown, Context>) {
  const id = context?.record?.id;
  const [limit, setLimit] = useState(10);
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const { rows, count, error, reload } = useReviews(fetch, id ? `account=${id}&limit=${limit}` : null);

  if (!id) return <swell-text>Save the customer to see their reviews.</swell-text>;

  const anonymize = async () => {
    setBusy(true);
    try {
      const res = await call<{ anonymized: number }>(fetch, `/customers/${id}/anonymize`, {});
      setMessage(`${res.anonymized} ${res.anonymized === 1 ? 'review' : 'reviews'} anonymized.`);
      setConfirming(false);
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '12px', fontFamily: 'var(--swell-font-family, system-ui, sans-serif)' }}>
      {error && <swell-status type="danger">{error}</swell-status>}
      {message && <swell-status type="success">{message}</swell-status>}
      {!rows && !error && <swell-skeleton />}
      {rows && !rows.length && <swell-text type="caption">This customer hasn't written any reviews.</swell-text>}
      {rows && !!rows.length && (
        <>
          <swell-text type="caption">
            {count} {count === 1 ? 'review' : 'reviews'}
          </swell-text>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {rows.map((r) => (
              <ReviewRow
                key={r.id}
                row={r}
                fetchFn={fetch}
                showProduct
                onChanged={(m) => {
                  setMessage(m);
                  reload();
                }}
              />
            ))}
          </ul>
          {count > rows.length && (
            <div>
              <Btn size="small" variant="secondary" appearance="outline" onClick={() => setLimit(limit + 10)}>
                Show more
              </Btn>
            </div>
          )}
          <swell-divider />
          {!confirming ? (
            <div>
              <Btn size="small" appearance="plain" onClick={() => setConfirming(true)}>
                Anonymize reviews…
              </Btn>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              <swell-status type="warning">
                For a privacy request: removes the customer's name, email, photos and account link from all their reviews. The review text stays. This can't be undone.
              </swell-status>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Btn size="small" loading={busy} onClick={anonymize}>
                  Anonymize {count} {count === 1 ? 'review' : 'reviews'}
                </Btn>
                <Btn size="small" appearance="plain" onClick={() => setConfirming(false)}>
                  Cancel
                </Btn>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
