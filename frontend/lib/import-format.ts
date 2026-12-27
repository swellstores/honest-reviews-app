// Reading review exports from other apps. Each app names its columns differently, so columns are matched by their
// normalized names against the names the common apps use (Judge.me, Shopify Product Reviews, Yotpo, Okendo, Stamped,
// Loox, and this app's own export). A file whose columns match nothing for stars, text and product can't be imported.

export interface ImportRow {
  line: number;
  ref: string;
  reason: string;
  product: { id?: string; handle?: string; sku?: string };
  rating: number;
  title: string;
  body: string;
  name: string;
  email: string;
  date: string | null;
  verified: boolean;
  status: "approved" | "submitted" | "rejected";
  reply: string;
  replyDate: string | null;
  photos: string[];
}

export type Field = keyof typeof COLUMNS;

const COLUMNS = {
  ref: ["id", "review_id", "reviewid", "review id"],
  product_id: ["product_id", "productid", "product id", "external_product_id", "swell_product_id"],
  product_handle: ["product_handle", "handle", "product handle", "product_url", "product url", "url", "product_slug", "slug"],
  sku: ["sku", "product_sku", "product sku", "variant_sku"],
  rating: ["rating", "score", "review_score", "review score", "stars", "star_rating"],
  title: ["title", "review_title", "review title", "headline", "subject"],
  body: ["body", "content", "review_content", "review content", "review", "review_body", "text", "comment", "message"],
  name: ["reviewer_name", "author", "name", "user_name", "user name", "display_name", "customer_name", "reviewer", "nickname"],
  email: ["reviewer_email", "email", "user_email", "user email", "customer_email", "author_email"],
  date: ["review_date", "date", "created_at", "date_created", "created", "submitted_at", "published_at", "date_published"],
  verified: ["verified", "verified_buyer", "verified buyer", "verified_purchase", "is_verified", "source_verified"],
  status: ["status", "state", "published", "curated", "approved", "is_published"],
  reply: ["reply", "store_reply", "merchant_reply", "public_reply", "comment_content", "response"],
  reply_date: ["reply_date", "replied_at", "reply date", "comment_created_at"],
  reason: ["hidden_reason", "rejected_reason", "hide_reason"],
  photos: ["picture_urls", "photos", "images", "image_urls", "photo_urls", "pictures", "media", "image"],
} as const;

const norm = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");

export function mapColumns(headers: string[]): Partial<Record<Field, number>> {
  const normalized = headers.map(norm);
  const map: Partial<Record<Field, number>> = {};
  for (const field of Object.keys(COLUMNS) as Field[]) {
    for (const alias of COLUMNS[field]) {
      const i = normalized.indexOf(norm(alias));
      if (i >= 0 && !Object.values(map).includes(i)) {
        map[field] = i;
        break;
      }
    }
  }
  return map;
}

export function missingColumns(map: Partial<Record<Field, number>>): string[] {
  const missing = [];
  if (map.rating === undefined) missing.push("stars (rating)");
  if (map.body === undefined) missing.push("review text (body)");
  if (map.product_id === undefined && map.product_handle === undefined && map.sku === undefined) missing.push("product (handle, id or SKU)");
  return missing;
}

function truthy(value: string): boolean {
  return /^(1|true|yes|y|verified|verified_buyer|ok)$/i.test(value.trim());
}

// Published, waiting or hidden in the app it came from. Spam stays hidden; anything else unpublished waits for review.
function statusOf(value: string | undefined): ImportRow["status"] {
  if (value === undefined) return "approved";
  const v = value.trim().toLowerCase();
  if (!v) return "approved";
  if (/^(1|true|yes|y|ok|published|approved|active|visible)$/.test(v)) return "approved";
  if (/spam|rejected|hidden/.test(v)) return "rejected";
  return "submitted";
}

// A product page address to its handle: /products/<handle>
function handleOf(value: string): string {
  const v = value.trim();
  const handle = v.match(/\/products\/([^/?#]+)/)?.[1] ?? v;
  try {
    return decodeURIComponent(handle).toLowerCase();
  } catch {
    // A stray %
    return handle.toLowerCase();
  }
}

function dateOf(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  const t = Date.parse(value.trim());
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

function ratingOf(value: string | undefined): number {
  const text = String(value ?? "").trim();
  const n = Number(text);
  if (!text || !Number.isFinite(n) || n <= 0) return 0;
  // Some apps export 0–100 or 0–10
  const scaled = n > 10 ? n / 20 : n > 5 ? n / 2 : n;
  return Math.min(5, Math.max(1, Math.round(scaled)));
}

export function readRows(table: string[][]): { map: Partial<Record<Field, number>>; rows: ImportRow[]; problems: { line: number; message: string }[] } {
  const [headers = [], ...data] = table;
  const map = mapColumns(headers);
  const cell = (row: string[], field: Field) => (map[field] === undefined ? undefined : row[map[field]!] ?? "");
  const rows: ImportRow[] = [];
  const problems: { line: number; message: string }[] = [];
  data.forEach((row, i) => {
    const line = i + 2;
    const rating = ratingOf(cell(row, "rating"));
    const body = (cell(row, "body") || "").trim();
    const product = {
      id: (cell(row, "product_id") || "").trim() || undefined,
      handle: cell(row, "product_handle") ? handleOf(cell(row, "product_handle")!) || undefined : undefined,
      sku: (cell(row, "sku") || "").trim() || undefined,
    };
    if (!rating) return problems.push({ line, message: "No star rating" });
    if (!body) return problems.push({ line, message: "No review text" });
    if (!product.id && !product.handle && !product.sku) return problems.push({ line, message: "No product" });
    const photos = (cell(row, "photos") || "")
      .split(/[\s,|;]+/)
      .map((u) => u.trim())
      .filter((u) => /^https:\/\/[^\s]+$/i.test(u))
      .slice(0, 4);
    rows.push({
      line,
      // Without an id column, the review's own content names it, so importing the same file twice skips it while
      // another file's rows on the same lines don't collide
      ref: (cell(row, "ref") || "").trim() || `h-${hash([product.id, product.handle, product.sku, rating, body, cell(row, "date"), cell(row, "name")].join("|"))}`,
      reason: (cell(row, "reason") || "").trim(),
      product,
      rating,
      title: (cell(row, "title") || "").trim().slice(0, 150),
      body: body.slice(0, 5000),
      name: (cell(row, "name") || "").trim().slice(0, 60),
      email: (cell(row, "email") || "").trim().toLowerCase().slice(0, 254),
      date: dateOf(cell(row, "date")),
      verified: truthy(cell(row, "verified") || ""),
      status: statusOf(cell(row, "status")),
      reply: (cell(row, "reply") || "").trim().slice(0, 5000),
      replyDate: dateOf(cell(row, "reply_date")),
      photos,
    });
  });
  return { map, rows, problems };
}

// This app's own export: the same columns the import reads, so a file can go back in
export const EXPORT_HEADERS = [
  "review_id",
  "product_id",
  "product_handle",
  "product_name",
  "rating",
  "title",
  "body",
  "reviewer_name",
  "reviewer_email",
  "review_date",
  "verified_buyer",
  "status",
  "hidden_reason",
  "store_reply",
  "reply_date",
  "photos",
  "helpful_votes",
  "featured",
  "employee",
  "source",
];

// cyrb53: a fast 53-bit string hash, enough to tell rows apart
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
