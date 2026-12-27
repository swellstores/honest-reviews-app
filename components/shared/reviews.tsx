import { h, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { NO_CONNECTION, REJECT_REASONS, STATUS_LABELS, type RejectReason, type Status } from '../../frontend/lib/labels';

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
  }).catch(() => {
    throw new Error(NO_CONNECTION);
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Something went wrong. Please try again.');
  return data as T;
}

// The kit's own colors, which follow the dashboard's theme
export const MUTED = { color: 'var(--swell-color-muted)' };
const STAR = 'var(--swell-color-warning)';
const NO_STAR = 'color-mix(in srgb, var(--swell-color-muted) 35%, transparent)';

// To the nearest half star, like the storefront: 4.3 shows four and a half
const HALF = { background: `linear-gradient(90deg, ${STAR} 50%, ${NO_STAR} 50%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' };

export function Stars({ rating }: { rating: number }) {
  const shown = Math.round(rating * 2) / 2;
  return (
    <span role="img" aria-label={`Rated ${Math.round(rating * 10) / 10} out of 5`} style={{ color: STAR, font: '13px/1 system-ui, sans-serif', letterSpacing: '1px', whiteSpace: 'nowrap' }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden="true" style={i <= shown ? undefined : i - 0.5 === shown ? HALF : { color: NO_STAR }}>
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
  const item = useRef<HTMLLIElement>(null);
  const buttons = useRef<HTMLDivElement>(null);
  const acted = useRef(false);

  // A change can take its own button away: the focus then goes to the review's first one
  useEffect(() => {
    if (acted.current && document.activeElement === document.body) buttons.current?.querySelector<HTMLElement>('swell-button')?.focus();
    acted.current = false;
  }, [row]);
  // Or the review out of the list, as Publish does under Pending: the focus, still on it or already lost with the form
  // to hide it, then goes to the one after it, or to the tab
  useEffect(
    () => () => {
      const li = item.current!;
      const next = li.nextElementSibling ?? li.previousElementSibling;
      const to = next ? next.querySelector<HTMLElement>('swell-button') : document.querySelector('swell-tabs')?.shadowRoot?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (acted.current && (document.activeElement === document.body || li.contains(document.activeElement))) to?.focus({ preventScroll: true });
    },
    [],
  );

  const act = async (body: Record<string, unknown>, done: string) => {
    setBusy(String(body.action));
    setError('');
    try {
      await call(fetchFn, `/reviews/${row.id}`, body);
      setHiding(false);
      setReplying(false);
      acted.current = true;
      onChanged(done);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const type = row.status === 'approved' ? 'success' : row.status === 'submitted' ? 'warning' : undefined;
  return (
    <li ref={item} style={{ display: 'grid', gap: '10px', padding: '14px 0', borderBottom: '1px solid var(--swell-color-border)' }}>
      <div style={{ display: 'flex', gap: '8px 24px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 320px', minWidth: 0, display: 'grid', gap: '4px', overflowWrap: 'anywhere' }}>
          <div style={{ display: 'flex', gap: '4px 8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <Stars rating={row.rating} />
            {row.title && <swell-text type="strong">{row.title}</swell-text>}
            <swell-badge size="small" type={type}>
              {STATUS_LABELS[row.status]}
            </swell-badge>
          </div>
          <swell-text style={{ whiteSpace: 'pre-line' }}>{row.body}</swell-text>
          <swell-text type="caption" style={MUTED}>
            {[
              row.name || 'A shopper',
              row.verified_buyer && 'Verified buyer',
              row.email,
              date(row.date_created),
              showProduct && row.product?.name,
              row.featured && 'Featured',
              row.status === 'rejected' && row.rejected_reason && `Hidden: ${REJECT_REASONS[row.rejected_reason]}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </swell-text>
          {row.reply?.body && !replying && (
            <swell-text type="caption" style={{ whiteSpace: 'pre-line' }}>
              Store reply: {row.reply.body}
            </swell-text>
          )}
        </div>
        <div ref={buttons} style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          {row.status !== 'approved' && (
            <Btn size="small" variant="secondary" loading={busy === 'publish'} onClick={() => act({ action: 'publish' }, 'Review published.')}>
              Publish
            </Btn>
          )}
          {row.status !== 'rejected' && (
            <Btn size="small" variant="secondary" appearance="plain" aria-expanded={hiding} onClick={() => setHiding(!hiding)}>
              Hide…
            </Btn>
          )}
          {row.status === 'approved' && (
            <Btn size="small" variant="secondary" appearance="plain" loading={busy === 'feature'} onClick={() => act({ action: 'feature', value: !row.featured }, row.featured ? 'No longer featured.' : 'Review featured.')}>
              {row.featured ? 'Unfeature' : 'Feature'}
            </Btn>
          )}
          <Btn size="small" variant="secondary" appearance="plain" aria-expanded={replying} onClick={() => setReplying(!replying)}>
            {row.reply?.body ? 'Edit reply' : 'Reply'}
          </Btn>
        </div>
      </div>
      {hiding && (
        <div style={{ display: 'grid', gap: '8px', maxWidth: '420px' }}>
          <swell-select label="Why hide it?" hint="Never for its rating. Reviewers we can email are told why." value={reason} onchange={(e: Event) => setReason((e.currentTarget as HTMLSelectElement).value)}>
            <swell-select-option value="">Choose a reason</swell-select-option>
            {(Object.keys(REJECT_REASONS) as RejectReason[]).map((r) => (
              <swell-select-option key={r} value={r}>
                {REJECT_REASONS[r]}
              </swell-select-option>
            ))}
          </swell-select>
          <div>
            <Btn size="small" disabled={!reason} loading={busy === 'hide'} onClick={() => act({ action: 'hide', reason }, 'Review hidden.')}>
              Hide review
            </Btn>
          </div>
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

// The list couldn't be read
export function Failed({ error, retry }: { error: string; retry: () => void }) {
  return (
    <swell-status type="danger">
      {error}
      <Btn slot="end" size="xsmall" variant="secondary" onClick={retry}>
        Try again
      </Btn>
    </swell-status>
  );
}

// Three reviews' worth of bars while the list loads
export function Waiting() {
  return (
    <div aria-busy="true" style={{ display: 'grid', gap: '20px' }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ display: 'grid', gap: '8px' }}>
          <swell-skeleton style={{ width: '35%' }} />
          <swell-skeleton style={{ width: '80%' }} />
        </div>
      ))}
    </div>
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
