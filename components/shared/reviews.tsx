import { h, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { REJECT_REASONS, STATUS_LABELS, type RejectReason, type Status } from '../../frontend/lib/labels';

// What the dashboard's Reviews tabs (product and customer pages) show and do. They call the app's admin routes with
// the frame's fetch, which adds the component token naming the signed-in store user.

export interface Row {
  id: string;
  rating: number;
  title?: string;
  body: string;
  name?: string;
  email?: string;
  status: Status;
  rejected_reason?: RejectReason;
  verified_buyer?: boolean;
  featured?: boolean;
  date_created?: string;
  reply?: { body?: string } | null;
  product?: { id: string; name: string } | null;
}

export type Fetch = typeof fetch;

export async function call<T>(fetchFn: Fetch, path: string, body?: unknown): Promise<T> {
  const res = await fetchFn(`/app-api/admin${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Something went wrong. Please try again.');
  return data as T;
}

// To the nearest half star, like the storefront: 4.3 shows four and a half
const HALF = { background: 'linear-gradient(90deg, #b7791f 50%, rgba(183, 121, 31, 0.3) 50%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' };

export function Stars({ rating }: { rating: number }) {
  const shown = Math.round(rating * 2) / 2;
  return (
    <span role="img" aria-label={`Rated ${Math.round(rating * 10) / 10} out of 5`} style={{ color: '#b7791f', letterSpacing: '1px', whiteSpace: 'nowrap' }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden="true" style={i <= shown ? undefined : i - 0.5 === shown ? HALF : { opacity: 0.3 }}>
          ★
        </span>
      ))}
    </span>
  );
}

const date = (iso?: string) => (iso ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(iso)) : '');

// One review with its actions. Hiding needs a reason from the fixed list.
export function ReviewRow({ row, fetchFn, onChanged, showProduct }: { row: Row; fetchFn: Fetch; onChanged: (msg: string) => void; showProduct?: boolean }) {
  const [reason, setReason] = useState('');
  const [hiding, setHiding] = useState(false);
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState(row.reply?.body || '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const act = async (body: Record<string, unknown>, done: string) => {
    setBusy(String(body.action));
    setError('');
    try {
      await call(fetchFn, `/reviews/${row.id}`, body);
      setHiding(false);
      setReplying(false);
      onChanged(done);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const type = row.status === 'approved' ? 'success' : row.status === 'submitted' ? 'warning' : undefined;
  return (
    <li style={{ display: 'grid', gap: '6px', padding: '12px 0', borderTop: '1px solid var(--swell-color-border, #e5e7eb)' }}>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
        <Stars rating={row.rating} />
        <swell-badge size="small" type={type}>
          {STATUS_LABELS[row.status]}
        </swell-badge>
        {row.verified_buyer && <swell-text type="caption">✓ Verified buyer</swell-text>}
        {row.featured && <swell-text type="caption">★ Featured</swell-text>}
      </div>
      {row.title && <swell-text type="strong">{row.title}</swell-text>}
      <swell-text style={{ whiteSpace: 'pre-line' }}>{row.body}</swell-text>
      <swell-text type="caption">
        {row.name || 'A shopper'}
        {row.email ? ` · ${row.email}` : ''} · {date(row.date_created)}
        {showProduct && row.product ? ` · ${row.product.name}` : ''}
        {row.status === 'rejected' && row.rejected_reason ? ` · Hidden: ${REJECT_REASONS[row.rejected_reason]}` : ''}
      </swell-text>
      {row.reply?.body && !replying && (
        <swell-text type="caption" style={{ whiteSpace: 'pre-line' }}>
          Store reply: {row.reply.body}
        </swell-text>
      )}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {row.status !== 'approved' && (
          <Btn size="small" loading={busy === 'publish'} onClick={() => act({ action: 'publish' }, 'Review published.')}>
            Publish
          </Btn>
        )}
        {row.status !== 'rejected' && (
          <Btn size="small" variant="secondary" appearance="outline" onClick={() => setHiding(!hiding)}>
            Hide…
          </Btn>
        )}
        {row.status === 'approved' && (
          <Btn size="small" variant="secondary" appearance="outline" loading={busy === 'feature'} onClick={() => act({ action: 'feature', value: !row.featured }, row.featured ? 'No longer featured.' : 'Review featured.')}>
            {row.featured ? 'Unfeature' : 'Feature'}
          </Btn>
        )}
        <Btn size="small" appearance="plain" onClick={() => setReplying(!replying)}>
          {row.reply?.body ? 'Edit reply' : 'Reply'}
        </Btn>
      </div>
      {hiding && (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <swell-select label="Why hide it?" hint="Never for its rating. Reviewers we can email are told why." value={reason} onchange={(e: Event) => setReason((e.currentTarget as HTMLSelectElement).value)}>
            <swell-select-option value="">Choose a reason</swell-select-option>
            {(Object.keys(REJECT_REASONS) as RejectReason[]).map((r) => (
              <swell-select-option key={r} value={r}>
                {REJECT_REASONS[r]}
              </swell-select-option>
            ))}
          </swell-select>
          <Btn size="small" disabled={!reason} loading={busy === 'hide'} onClick={() => act({ action: 'hide', reason }, 'Review hidden.')}>
            Hide review
          </Btn>
        </div>
      )}
      {replying && (
        <div style={{ display: 'grid', gap: '8px' }}>
          <swell-textarea label="Store reply, shown under the review" rows={3} maxlength={5000} value={reply} oninput={(e: Event) => setReply((e.currentTarget as HTMLTextAreaElement).value)} />
          <div>
            <Btn size="small" loading={busy === 'reply'} onClick={() => act({ action: 'reply', body: reply }, reply.trim() ? 'Reply saved.' : 'Reply removed.')}>
              Save reply
            </Btn>
          </div>
        </div>
      )}
      {error && <swell-status type="danger">{error}</swell-status>}
    </li>
  );
}

export function useReviews(fetchFn: Fetch, query: string | null) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (query === null) return;
    let live = true;
    call<{ reviews: Row[]; count: number }>(fetchFn, `/reviews?${query}`).then(
      (d) => {
        if (!live) return;
        setRows(d.reviews);
        setCount(d.count);
        setError('');
      },
      (e) => live && setError((e as Error).message),
    );
    return () => {
      live = false;
    };
  }, [fetchFn, query, tick]);
  return { rows, count, error, reload: () => setTick((t) => t + 1) };
}

// swell-button with a click handler. Swell UI's Preact types (0.1.3) declare no onclick for its elements, though the
// element is a normal clickable element, so the button is created without JSX typing.
export function Btn({ onClick, children, ...rest }: { onClick?: () => void; children?: ComponentChildren; [attr: string]: unknown }) {
  return h('swell-button', { ...rest, onClick }, children);
}
