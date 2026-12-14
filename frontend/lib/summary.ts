// AI summaries of a product's reviews: when one is due, what the model is asked, and how its answer is read.

// A product gets its first summary at 3 published reviews, and a new one when the count has moved by 3 and by a fifth
// since the last (so a product with 200 reviews waits for 40 more), or dropped below what the summary was written from.
export function dueForSummary(reviewCount: unknown, summaryCount: unknown): boolean {
  const now = Number(reviewCount) || 0;
  if (now < 3) return false;
  const then = Number(summaryCount) || 0;
  if (!then) return true;
  if (now < then) return true;
  return now - then >= Math.max(3, Math.ceil(then / 5));
}

const clip = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function summaryPrompt(productName: string, reviews: { rating: number; title?: string; body?: string }[], locales: string[]) {
  const system = [
    "You summarize a store's product reviews for shoppers deciding whether to buy.",
    'Write 2 or 3 plain sentences, at most 60 words: what most reviewers like, and any common complaint, in proportion to how often each comes up.',
    "Use only what the reviews say. Don't invent details, quote or name reviewers, give star counts, or sound like an advertisement.",
    'Reply with a JSON object only, with one key per language code given, each value the summary written in that language.',
  ].join(' ');
  const user = JSON.stringify({
    product: clip(productName, 200),
    languages: locales,
    reviews: reviews.map((r) => ({ stars: r.rating, title: clip(r.title, 150), text: clip(r.body, 600) })),
  });
  return { system, user };
}

// The model's JSON: one summary per language asked for. null when it isn't readable or has none of them.
export function parseSummaries(answer: string, locales: string[]): Record<string, string> | null {
  const start = answer.indexOf('{');
  const end = answer.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(answer.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const text: Record<string, string> = {};
  for (const code of locales) {
    const value = (parsed as Record<string, unknown>)[code];
    if (typeof value === 'string' && value.trim()) text[code] = value.replace(/\s+/g, ' ').trim().slice(0, 600);
  }
  return Object.keys(text).length ? text : null;
}

// The summary for a page's language: the same code, else the same language, else the store's own
export function summaryFor(text: Record<string, string> | null | undefined, locale: string | null | undefined, storeLocale: string | null | undefined): string {
  if (!text) return '';
  const lang = (c?: string | null) => (c || '').toLowerCase().split(/[-_]/)[0];
  const codes = Object.keys(text);
  const pick =
    codes.find((c) => c.toLowerCase() === (locale || '').toLowerCase()) ||
    codes.find((c) => lang(c) === lang(locale)) ||
    codes.find((c) => c === storeLocale) ||
    codes.find((c) => lang(c) === lang(storeLocale)) ||
    codes[0];
  return pick ? text[pick] : '';
}
