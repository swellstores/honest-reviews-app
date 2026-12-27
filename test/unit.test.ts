// Run: npm test (node's test runner, TypeScript stripped by node)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../functions/lib/rating.ts';
import { parseCsv, toCsv } from '../frontend/lib/csv.ts';
import { mapColumns, missingColumns, readRows, EXPORT_HEADERS } from '../frontend/lib/import-format.ts';
import { policyLines, readSettings } from '../frontend/lib/settings.ts';
import { BUILT_IN, EN, shopperLanguage, storefrontText, TEXT_SECTION_KEYS, unsubscribeLocale } from '../frontend/lib/text.ts';
import { readFileSync } from 'node:fs';
import { whereFor } from '../frontend/lib/admin.ts';
import { cleanText, displayName, isEmail, publicReview } from '../frontend/lib/reviews.ts';
import { ago, dateFull, dateShort } from '../frontend/lib/dates.ts';
import { niceTicks } from '../frontend/lib/reports.ts';
import { stripPhotoMetadata } from '../frontend/lib/photo-metadata.ts';

import { feedXml, reviewXml } from '../frontend/lib/google-feed.ts';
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
    requests: { enabled: false, days: 7, reminder: false, reminderDays: 7 },
  });
  assert.equal(readSettings({ requests: { reminder: true, reminder_days: 90 } }).requests.reminderDays, 7);
  assert.equal(readSettings({ reviews: { who_can_review: 'everyone' } }).whoCanReview, 'anyone');
  assert.equal(readSettings({ requests: { enabled: true, days: 500 } }).requests.days, 60);
});

test('storefront text: every language has every phrase, with the same {names}', () => {
  const names = (v: string) => (v.match(/\{\w+\}/g) ?? []).sort().join();
  for (const [lang, text] of Object.entries(BUILT_IN)) {
    assert.deepEqual(Object.keys(text).sort(), Object.keys(EN).sort(), lang);
    for (const key of Object.keys(EN) as (keyof typeof EN)[]) {
      assert.ok(text[key].trim(), `${lang}.${key}`);
      assert.equal(names(text[key]), names(EN[key]), `${lang}.${key}`);
    }
  }
});

test('storefront text: the settings sections list every phrase once', async () => {
  const { readFile } = await import('node:fs/promises');
  const ids = async (file: string) => JSON.parse(await readFile(new URL(`../settings/${file}`, import.meta.url), 'utf8')).fields.map((f: { id: string }) => f.id);
  const text = await ids('text.json');
  const labels = await ids('labels.json');
  assert.deepEqual(text, [...TEXT_SECTION_KEYS]);
  assert.deepEqual([...text, ...labels].sort(), Object.keys(EN).sort());
});

test('storefront text: the store language takes the merchant text, another language its translation, then ours', () => {
  const raw = {
    text: { heading: 'Reviews', write: '  ' },
    labels: { sort_newest: 'Latest' },
    $locale: { es: { text: { heading: 'Reseñas' } } },
  };
  // An English store, on its own pages (no page language) and in English
  assert.equal(storefrontText(raw, null, 'en-US').text.heading, 'Reviews');
  assert.equal(storefrontText(raw, 'en-GB', 'en-US').text.sort_newest, 'Latest');
  assert.equal(storefrontText(raw, null, 'en-US').text.write, EN.write);
  // Its Spanish pages: the merchant's translation, else ours
  const es = storefrontText(raw, 'es-MX', 'en-US');
  assert.equal(es.lang, 'es-MX');
  assert.equal(es.text.heading, 'Reseñas');
  assert.equal(es.text.sort_newest, BUILT_IN.es.sort_newest);
  // French: no translation of theirs, so ours, not their English
  assert.equal(storefrontText(raw, 'fr', 'en-US').text.heading, BUILT_IN.fr.heading);
  // A language we don't have: the store language's text
  assert.equal(storefrontText(raw, 'sv', 'en-US').text.heading, 'Reviews');
  // A German store with one language: its pages say no language, so German
  const de = storefrontText({}, undefined, 'de-DE');
  assert.equal(de.lang, 'de-DE');
  assert.equal(de.text.write, BUILT_IN.de.write);
  // No store language known: English
  assert.equal(storefrontText({}, 'not a code', null).text.write, EN.write);
});

test('"How reviews work" follows the settings, in the shopper\'s language', () => {
  const settings = readSettings({ reviews: { who_can_review: 'verified', publishing: 'hold_all' } });
  const lines = policyLines(settings, EN);
  assert.equal(lines[0], EN.policy_who_verified);
  assert.equal(lines[2], EN.policy_publish_hold);
  assert.equal(lines[lines.length - 1], EN.policy_not_rewarded);
  assert.equal(policyLines(settings, BUILT_IN.it)[0], BUILT_IN.it.policy_who_verified);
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

test('import: a stray % in a product handle stays as it is', () => {
  const { rows, problems } = readRows(parseCsv('rating,body,product_handle\n5,Great socks,100%-Wool\n4,Good hat,/products/na%C3%AFve-hat\n'));
  assert.deepEqual([rows.map((r) => r.product.handle), problems], [['100%-wool', 'naïve-hat'], []]);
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

test('imported photos lose their Exif, XMP and text blocks', () => {
  const seg = (marker: number, body: number[]) => [0xff, marker, 0, body.length + 2, ...body];
  const jpeg = new Uint8Array([0xff, 0xd8, ...seg(0xe0, [1, 2]), ...seg(0xe1, [9, 9, 9]), ...seg(0xed, [8]), ...seg(0xdb, [3]), 0xff, 0xda, 7, 7, 0xff, 0xd9]);
  assert.deepEqual([...stripPhotoMetadata(jpeg, 'image/jpeg')], [0xff, 0xd8, ...seg(0xe0, [1, 2]), ...seg(0xdb, [3]), 0xff, 0xda, 7, 7, 0xff, 0xd9]);

  const chunk = (name: string, body: number[]) => [0, 0, 0, body.length, ...[...name].map((c) => c.charCodeAt(0)), ...body, 1, 2, 3, 4];
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  const png = new Uint8Array([...sig, ...chunk('IHDR', [5]), ...chunk('eXIf', [6]), ...chunk('tEXt', [7]), ...chunk('IDAT', [8]), ...chunk('IEND', [])]);
  assert.deepEqual([...stripPhotoMetadata(png, 'image/png')], [...sig, ...chunk('IHDR', [5]), ...chunk('IDAT', [8]), ...chunk('IEND', [])]);

  const riff = (name: string, body: number[]) => [...[...name].map((c) => c.charCodeAt(0)), body.length, 0, 0, 0, ...body];
  const webpBody = [...riff('VP8X', [0x0c | 0x10, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...riff('VP8 ', [1, 2]), ...riff('EXIF', [3, 4]), ...riff('XMP ', [5, 6])];
  const webp = new Uint8Array([82, 73, 70, 70, webpBody.length + 4, 0, 0, 0, 87, 69, 66, 80, ...webpBody]);
  const out = stripPhotoMetadata(webp, 'image/webp');
  const keptBody = [...riff('VP8X', [0x10, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...riff('VP8 ', [1, 2])];
  assert.deepEqual([...out], [82, 73, 70, 70, keptBody.length + 4, 0, 0, 0, 87, 69, 66, 80, ...keptBody]);

  const junk = new Uint8Array([1, 2, 3]);
  assert.equal(stripPhotoMetadata(junk, 'image/jpeg'), junk);
});

test('reviews save the language they were written in, as a short code', () => {
  assert.equal(shopperLanguage('es-MX', 'en-US'), 'es');
  assert.equal(shopperLanguage(undefined, 'de-DE'), 'de');
  assert.equal(shopperLanguage('<script>', 'fr'), 'fr');
  assert.equal(shopperLanguage(null, null), 'en');
});

test('every shopper email phrase is a field with every built-in language, and the templates use only those', () => {
  for (const name of ['review-request', 'review-reminder', 'review-published', 'review-hidden', 'question-answered']) {
    const note = JSON.parse(readFileSync(`notifications/${name}.json`, 'utf8'));
    const languages = Object.keys(BUILT_IN).filter((l) => l !== 'en').sort();
    assert.deepEqual(Object.keys(note.$locale).sort(), languages, name);
    for (const l of languages) assert.ok(note.$locale[l].subject, `${name} ${l} subject`);
    const ids = new Set(note.fields.map((f: { id: string }) => f.id));
    for (const field of note.fields) {
      assert.ok(field.default, `${name} ${field.id}`);
      for (const l of languages) assert.ok(field.$locale?.[l]?.default, `${name} ${field.id} ${l}`);
    }
    const template = readFileSync(`notifications/${name}.tpl`, 'utf8');
    for (const [, id] of template.matchAll(/content\.(\w+)/g)) assert.ok(ids.has(id), `${name}.tpl uses ${id}`);
    assert.doesNotMatch(template, /\b(Hi|Thanks|Write a review|We couldn't)\b/, `${name}.tpl has English words`);
  }
});

test("unsubscribe page: the request's language, else the browser's, else the store's", () => {
  assert.equal(unsubscribeLocale('es', 'fr-FR,fr;q=0.9', 'en-US'), 'es');
  assert.equal(unsubscribeLocale('ru', 'en', 'en-US'), 'ru');
  assert.equal(unsubscribeLocale(null, 'ja,de-DE;q=0.9', 'en-US'), 'de-DE');
  assert.equal(unsubscribeLocale(undefined, 'en-GB', 'en-US'), 'en-US');
  assert.equal(unsubscribeLocale(undefined, 'ja,ko;q=0.8', 'en-US'), null);
  const raw = { labels: { unsubscribe_title: 'Stop our emails?' }, $locale: { ru: { labels: { unsubscribe_title: 'Больше не присылать?' } } } };
  assert.equal(storefrontText(raw, 'ru', 'en-US').text.unsubscribe_title, 'Больше не присылать?');
  assert.equal(storefrontText(raw, 'ru', 'en-US').text.unsubscribe_button, 'Stop review requests');
  assert.equal(storefrontText(raw, 'es', 'en-US').text.unsubscribe_title, BUILT_IN.es.unsubscribe_title);
  assert.equal(storefrontText(raw, null, 'en-US').text.unsubscribe_title, 'Stop our emails?');
});

test('Google reviews feed: schema order, escaped text, anonymous reviewers', () => {
  const r = reviewXml({ id: 'r1', rating: 4, title: 'Soft & "warm"', body: 'Nice <3\u0001', date: '2026-12-01T10:00:00Z', photos: [], product: { name: 'Sweater', url: 'https://shop.example/products/sweater', sku: 'S-1' } }, 'Un comprador');
  assert.match(r, /<reviewer><name is_anonymous="true">Un comprador<\/name><\/reviewer>/);
  assert.match(r, /<title>Soft &amp; &quot;warm&quot;<\/title><content>Nice &lt;3<\/content>/);
  const order = ['review_id', 'reviewer', 'review_timestamp', 'title', 'content', 'review_url', 'ratings', 'products'].map((t) => r.indexOf(`<${t}`));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.match(feedXml('Shop', [r]), /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<feed [^>]+>\n<version>2\.3<\/version>/);
});

test('AI summaries: when one is due, reading the answer, and the page language', async () => {
  const { dueForSummary, parseSummaries, summaryFor } = await import('../frontend/lib/summary');
  assert.equal(dueForSummary(2, 0), false);
  assert.equal(dueForSummary(3, undefined), true);
  assert.equal(dueForSummary(5, 3), false);
  assert.equal(dueForSummary(6, 3), true);
  assert.equal(dueForSummary(230, 200), false);
  assert.equal(dueForSummary(240, 200), true);
  assert.equal(dueForSummary(4, 6), true);
  assert.deepEqual(parseSummaries('Here:\n{"en-US":" Soft  and warm. ","es":"Suave."}', ['en-US', 'es', 'ru']), { 'en-US': 'Soft and warm.', es: 'Suave.' });
  assert.equal(parseSummaries('no json', ['en']), null);
  assert.equal(parseSummaries('{"fr":"x"}', ['en']), null);
  const text = { 'en-US': 'EN', es: 'ES' };
  assert.equal(summaryFor(text, 'es-MX', 'en-US'), 'ES');
  assert.equal(summaryFor(text, 'de', 'en-US'), 'EN');
  assert.equal(summaryFor(null, 'es', 'en'), '');
});

test('review form questions: keys, translations by row, products by tag, and answers kept', async () => {
  const { formQuestions, questionsFor, cleanAnswers, answerFilter, questionKey } = await import('../frontend/lib/form');
  assert.equal(questionKey('¿Qué tal queda?'), 'que_tal_queda');
  const raw = {
    form: {
      questions: [
        { label: 'How does it fit?', answers: 'Runs small\nTrue to size\nRuns large' },
        { label: 'Pressure', answers: 'Too light\nJust right', tags: ['Massage'] },
        { label: 'One answer only', answers: 'Yes' },
      ],
    },
    $locale: { es: { form: { questions: [{ label: '¿Qué tal queda?', answers: 'Pequeño\nJusto\nGrande' }, { label: 'Presión', answers: 'Suave' }] } } },
  };
  const es = formQuestions(raw, 'es');
  assert.deepEqual(es.map((q) => [q.key, q.label, q.answers]), [
    ['how_does_it_fit', '¿Qué tal queda?', ['Pequeño', 'Justo', 'Grande']],
    ['pressure', 'Presión', ['Too light', 'Just right']],
  ]);
  assert.deepEqual(questionsFor(es, ['massage']).length, 2);
  assert.deepEqual(questionsFor(es, ['oil']).map((q) => q.key), ['how_does_it_fit']);
  assert.deepEqual(cleanAnswers({ how_does_it_fit: '2', pressure: 5, other: 1 }, es), { how_does_it_fit: 2 });
  assert.deepEqual(answerFilter('how_does_it_fit:1', es), { key: 'how_does_it_fit', answer: 1 });
  assert.equal(answerFilter('how_does_it_fit:7', es), null);
  assert.equal(answerFilter('$where:1', es), null);
});

test('dashboard dates: the store\'s time zone, short, and the year only when it isn\'t this one', () => {
  const now = Date.parse('2026-12-27T12:00:00Z');
  const back = (ms: number) => ago(new Date(now - ms).toISOString(), 'UTC', now);
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  assert.deepEqual([-MINUTE / 2, 0, 59_000, MINUTE, 59 * MINUTE, HOUR, 23.9 * HOUR, 24 * HOUR, 47 * HOUR, 6.9 * 24 * HOUR].map(back), [
    'just now', 'just now', 'just now', '1m ago', '59m ago', '1h ago', '23h ago', '1d ago', '1d ago', '6d ago',
  ]);
  assert.equal(back(7 * 24 * HOUR), 'Dec 20');
  assert.equal(back(-24 * HOUR), 'Dec 28', 'a day ahead is a date');
  assert.equal(dateShort('2025-12-31T23:00:00Z', 'UTC', now), 'Dec 31, 2025');
  assert.equal(dateShort('2025-12-31T23:00:00Z', 'Pacific/Auckland', now), 'Jan 1', 'already this year there');
  assert.equal(dateShort('2026-10-03T02:00:00Z', 'America/Los_Angeles', now), 'Oct 2');
  assert.equal(dateShort('2026-12-01T00:00:00.000Z', 'America/Los_Angeles', now), 'Dec 1', 'an imported date without a time keeps its day');
  assert.equal(dateShort('2025-01-01T00:00:00Z', 'America/Los_Angeles', now), 'Jan 1, 2025');
  assert.equal(dateFull('2026-10-03T14:05:00Z', 'UTC').replace(/\s/g, ' '), 'Oct 3, 2026, 2:05 PM');
  for (const none of [undefined, null, '', 'soon']) assert.deepEqual([dateShort(none, 'UTC', now), dateFull(none, 'UTC'), ago(none, 'UTC', now)], ['', '', '']);
});

test('reports: a chart\'s scale has round numbers at every size, written short without rounding', () => {
  const short = new Intl.NumberFormat('en-US', { notation: 'compact' }).format;
  const scale = (max: number) => niceTicks(max).map(short).join(' ');
  assert.equal(scale(4), '0 2 4');
  assert.equal(scale(5), '0 5 10');
  assert.equal(scale(41), '0 25 50');
  assert.equal(scale(4100), '0 2.5K 5K');
  assert.equal(scale(10_500), '0 10K 20K');
  assert.equal(scale(1_224_567), '0 1M 2M');
  assert.equal(scale(2_000_001), '0 2M 4M');
});
