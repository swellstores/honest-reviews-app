// Run: npm test (node's test runner, TypeScript stripped by node)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../functions/lib/rating.ts';
import { parseCsv, toCsv } from '../frontend/lib/csv.ts';
import { mapColumns, missingColumns, readRows, EXPORT_HEADERS } from '../frontend/lib/import-format.ts';
import { policyLines, readSettings, readText, TEXT_DEFAULTS } from '../frontend/lib/settings.ts';
import { whereFor } from '../frontend/lib/admin.ts';
import { cleanText, displayName, isEmail, publicReview } from '../frontend/lib/reviews.ts';

test('product rating: average to one decimal, counts per star, junk ignored', () => {
  assert.deepEqual(summarize([5, 4, 4, 3, 0, 6, 2.5]), {
    rating: 4,
    review_count: 4,
    rating_counts: { '1': 0, '2': 0, '3': 1, '4': 2, '5': 1 },
  });
  assert.equal(summarize([]).rating, 0);
  assert.equal(summarize([5, 4]).rating, 4.5);
  assert.equal(summarize([5, 5, 4]).rating, 4.7);
});

test('csv: quotes, commas, line breaks and a BOM survive a round trip', () => {
  const rows = [['a', 'b,c', 'say "hi"'], ['line\nbreak', '', '3']];
  assert.deepEqual(parseCsv('﻿' + toCsv(rows)), rows);
});

test('csv export: cells that start like formulas are made plain text', () => {
  assert.equal(toCsv([['=HYPERLINK("x")', '+1', 'ok']]), '"\'=HYPERLINK(""x"")",\'+1,ok\r\n');
});

test('import: a Judge.me export maps every column', () => {
  const csv =
    'title,body,rating,review_date,source,curated,reviewer_name,reviewer_email,product_id,product_handle,reply,reply_date,picture_urls,ip_address,location\n' +
    'Great,Loved it a lot,5,2025-03-01 10:00:00 UTC,web,ok,Jane D.,jane@example.com,123,harbor-sweater,Thanks!,2025-03-02,https://cdn.judge.me/a.jpg,1.2.3.4,US\n' +
    'Spammy,Buy cheap,1,2025-03-03,web,spam,Bot,,123,harbor-sweater,,,,,\n' +
    'Waiting,Not yet curated,3,2025-03-04,web,not-yet,Sam,,,harbor-sweater,,,,,\n';
  const { rows, problems, map } = readRows(parseCsv(csv));
  assert.equal(problems.length, 0);
  assert.equal(map.email, 7);
  assert.equal(rows[0].product.handle, 'harbor-sweater');
  assert.equal(rows[0].status, 'approved');
  assert.equal(rows[0].reply, 'Thanks!');
  assert.deepEqual(rows[0].photos, ['https://cdn.judge.me/a.jpg']);
  assert.equal(rows[0].date, '2025-03-01T10:00:00.000Z');
  assert.equal(rows[1].status, 'rejected');
  assert.equal(rows[2].status, 'submitted');
});

test('import: Shopify Product Reviews and Yotpo-style columns', () => {
  const shopify = readRows(
    parseCsv('product_handle,state,rating,title,author,email,location,body,reply,created_at,replied_at\nwool-socks,published,4,Warm,Ann,a@x.co,,Nice and warm,,2024-01-01,\n'),
  );
  assert.equal(shopify.rows[0].name, 'Ann');
  assert.equal(shopify.rows[0].status, 'approved');
  const yotpo = readRows(
    parseCsv(
      'Review Title,Review Content,Review Score,Date,Product URL,User Name,User Email,Published\nOk,Fine thing,80,2024-02-02,https://shop.example.com/products/wool-socks?x=1,Bo,b@x.co,false\n',
    ),
  );
  assert.equal(yotpo.rows[0].rating, 4);
  assert.equal(yotpo.rows[0].product.handle, 'wool-socks');
  assert.equal(yotpo.rows[0].status, 'submitted');
});

test("import: this app's own export reads back, hidden stays hidden", () => {
  const csv = toCsv([EXPORT_HEADERS, ['r1', 'p1', 'socks', 'Socks', 2, 'Meh', 'Too thin for me', 'Al', '', '2024-05-05', 'yes', 'hidden', 'spam', '', '', '', 0, 'no', 'no', 'form']]);
  const { rows } = readRows(parseCsv(csv));
  assert.equal(rows[0].ref, 'r1');
  assert.equal(rows[0].status, 'rejected');
  assert.equal(rows[0].verified, true);
});

test('import: rows without stars, text or product are reported, not imported', () => {
  const { rows, problems } = readRows(parseCsv('rating,body,product_handle\n,No stars,x\n4,,x\n4,No product,\n'));
  assert.equal(rows.length, 0);
  assert.deepEqual(
    problems.map((p) => p.message),
    ['No star rating', 'No review text', 'No product'],
  );
  assert.deepEqual(missingColumns(mapColumns(['title'])), ['stars (rating)', 'review text (body)', 'product (handle, id or SKU)']);
});

test('settings: defaults, and only known values', () => {
  assert.deepEqual(readSettings({}), {
    whoCanReview: 'anyone',
    publishing: 'verified_now',
    photos: true,
    helpfulVotes: true,
    requests: { enabled: false, days: 7 },
  });
  assert.equal(readSettings({ reviews: { who_can_review: 'everyone' } }).whoCanReview, 'anyone');
  assert.equal(readSettings({ requests: { enabled: true, days: 500 } }).requests.days, 60);
});

test('storefront text: translation, then own text, then default', () => {
  const raw = { text: { heading: 'Reviews', write: '  ' }, $locale: { es: { text: { heading: 'Reseñas' } } } };
  assert.equal(readText(raw, 'es-MX').heading, 'Reseñas');
  assert.equal(readText(raw, 'fr').heading, 'Reviews');
  assert.equal(readText(raw).write, TEXT_DEFAULTS.write);
});

test('"How reviews work" follows the settings', () => {
  const lines = policyLines(readSettings({ reviews: { who_can_review: 'verified', publishing: 'hold_all' } }));
  assert.match(lines[0], /bought/);
  assert.match(lines[2], /every review/);
  assert.match(lines[lines.length - 1], /aren't paid for/);
});

test('shoppers never get private fields', () => {
  const shown = publicReview({
    id: 'r',
    product_id: 'p',
    rating: 5,
    body: 'b',
    status: 'approved',
    email: 'x@y.z',
    account_id: 'a',
    photos: [{ file: { url: 'https://a' } }, { file: { url: 'https://b' }, hidden: true }],
  } as never);
  assert.equal('email' in shown, false);
  assert.equal('account_id' in shown, false);
  assert.deepEqual(shown.photos, [{ url: 'https://a' }]);
});

test('text cleanup and names', () => {
  assert.equal(cleanText('  a\u0000b \t c\n\n\n\nd ', 100), 'ab c\n\nd');
  assert.equal(cleanText(5, 10), '');
  assert.equal(displayName('jane', 'doe'), 'jane D.');
  assert.equal(displayName('', ''), '');
  assert.equal(isEmail('a@b.co'), true);
  assert.equal(isEmail('a@b'), false);
});

test('admin search escapes regex characters and filters soft-deleted reviews', () => {
  const where = whereFor({ search: 'a.b(', status: 'submitted', stars: 9 }) as Record<string, any>;
  assert.equal(where.deleted.$ne, true);
  assert.equal(where.status, 'submitted');
  assert.equal(where.rating, undefined);
  assert.equal(where.$or[0].title.$regex, 'a\\.b\\(');
});

test('import: rows without an id get a content id, stable across files; hidden reasons come back', () => {
  const a = readRows(parseCsv('rating,body,product_handle\n5,Great socks,socks\n4,Good hat,hat\n'));
  const b = readRows(parseCsv('rating,body,product_handle\n3,Different review,socks\n'));
  const again = readRows(parseCsv('rating,body,product_handle\n5,Great socks,socks\n'));
  assert.notEqual(a.rows[0].ref, b.rows[0].ref);
  assert.equal(a.rows[0].ref, again.rows[0].ref);
  const hidden = readRows(parseCsv('rating,body,product_handle,status,hidden_reason\n1,Call me 555,socks,hidden,private_info\n'));
  assert.equal(hidden.rows[0].status, 'rejected');
  assert.equal(hidden.rows[0].reason, 'private_info');
});
