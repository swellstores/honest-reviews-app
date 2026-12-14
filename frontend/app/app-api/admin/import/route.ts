import type { SwellBackendAPI, SwellRequestContext } from "@swell/apps-sdk";
import type { ImportRow } from "@/lib/import-format";
import { REJECT_REASONS } from "@/lib/labels";
import { adminContext, appPath, backendOf, fail, handle, json } from "@/lib/swell";
import { stripPhotoMetadata } from "@/lib/photo-metadata";
import { updateRating } from "@/lib/reviews";

const MAX_ROWS = 25;
const MAX_PHOTO_BYTES = 5_000_000;

type Outcome = { line: number; result: "imported" | "skipped" | "failed"; message?: string };

// One batch of rows the import page already read and checked. Each becomes a review marked as imported, matched to a
// product by id, handle or SKU. A row imported before (same id from the file) is skipped, so a batch can be re-sent.
export function POST(request: Request) {
  return handle(async () => {
    const { context, user } = await adminContext(request);
    const input = (await request.json().catch(() => null)) as { rows?: ImportRow[]; photos?: boolean } | null;
    const rows = Array.isArray(input?.rows) ? input!.rows.slice(0, MAX_ROWS) : [];
    if (!rows.length) fail("No rows to import.");
    const backend = backendOf(context);
    const products = new Map<string, string | null>();
    const outcomes: Outcome[] = [];
    for (const row of rows) {
      try {
        outcomes.push(await importRow(backend, context, user.userId, row, products, input?.photos !== false));
      } catch (error) {
        console.error("Import row failed", row.line, error);
        outcomes.push({ line: row.line, result: "failed", message: "Couldn't be saved" });
      }
    }
    // Each product of the batch is rated once here; the functions skip imported reviews as they're created
    const rated = new Set([...products.values()].filter((id): id is string => Boolean(id)));
    await Promise.all([...rated].map((id) => updateRating(backend, context, id).catch((error) => console.error("Rating failed", id, error))));
    return json({ outcomes });
  });
}

async function productId(backend: SwellBackendAPI, row: ImportRow, cache: Map<string, string | null>): Promise<string | null> {
  const keys: [string, () => Promise<string | null>][] = [];
  const { id, handle, sku } = row.product || {};
  const one = (path: string, query: Record<string, unknown> = {}) =>
    backend.get<{ id?: string } | null>(path, { fields: "id", ...query }).then((p) => p?.id ?? null).catch(() => null);
  if (id && /^[a-f0-9]{24}$/.test(id)) keys.push([`id:${id}`, () => one(`/products/${id}`)]);
  if (handle && /^[A-Za-z0-9_.~%-]{1,200}$/.test(handle)) keys.push([`handle:${handle}`, () => one(`/products/${encodeURIComponent(handle)}`)]);
  if (sku) {
    keys.push([
      `sku:${sku}`,
      async () =>
        (await one("/products/:last", { sku })) ??
        (await backend.get<{ parent_id?: string } | null>("/products:variants/:last", { sku, fields: "parent_id" }).then((v) => v?.parent_id ?? null).catch(() => null)),
    ]);
  }
  for (const [key, find] of keys) {
    if (!cache.has(key)) cache.set(key, await find());
    const found = cache.get(key);
    if (found) return found;
  }
  return null;
}

async function importRow(
  backend: SwellBackendAPI,
  context: SwellRequestContext,
  userId: string,
  row: ImportRow,
  products: Map<string, string | null>,
  withPhotos: boolean,
): Promise<Outcome> {
  const rating = Number(row.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { line: row.line, result: "failed", message: "No star rating" };
  if (typeof row.body !== "string" || !row.body.trim()) return { line: row.line, result: "failed", message: "No review text" };
  const pid = await productId(backend, row, products);
  if (!pid) return { line: row.line, result: "failed", message: "No matching product" };

  const reviews = appPath(context, "reviews");
  const ref = String(row.ref || "").slice(0, 200);
  if (!ref) return { line: row.line, result: "failed", message: "No review id" };
  const existing = await backend.get(`${reviews}/:last`, { import_ref: ref, product_id: pid, fields: "id" });
  if (existing) return { line: row.line, result: "skipped", message: "Imported before" };

  const photos = withPhotos ? await copyPhotos(backend, row.photos) : [];
  const status = ["approved", "submitted", "rejected"].includes(row.status) ? row.status : "approved";
  const now = new Date().toISOString();
  const email = typeof row.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(row.email) ? row.email : undefined;
  await backend.post(reviews, {
    product_id: pid,
    rating,
    title: String(row.title || "").slice(0, 150),
    body: row.body.trim().slice(0, 5000),
    ...(String(row.name || "").trim() ? { name: String(row.name).trim().slice(0, 60) } : {}),
    ...(email ? { email } : {}),
    photos,
    status,
    published: status === "approved",
    // A hidden review keeps the reason it was hidden for, when the file says (this app's export does); spam from
    // other apps' moderation is spam
    ...(status === "rejected" ? { rejected_reason: Object.hasOwn(REJECT_REASONS, row.reason) ? row.reason : "spam" } : {}),
    date_published: row.date || now,
    verified_buyer: row.verified === true,
    ...(row.reply ? { reply: { body: String(row.reply).slice(0, 5000), date: row.replyDate || row.date || now } } : {}),
    source: "import",
    import_ref: ref,
    history: [{ action: "imported", user_id: userId, date: now }],
  });
  return { line: row.line, result: "imported" };
}

// Photos are copied into the store's files, so they stay when the old app is removed
async function copyPhotos(backend: SwellBackendAPI, urls: unknown) {
  if (!Array.isArray(urls)) return [];
  const photos = [];
  for (const url of urls.slice(0, 4)) {
    if (typeof url !== "string" || !/^https:\/\//i.test(url)) continue;
    try {
      const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(8000) });
      const type = (res.headers.get("content-type") || "").split(";")[0].trim();
      if (!res.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type)) continue;
      const fetched = new Uint8Array(await res.arrayBuffer());
      if (fetched.length > MAX_PHOTO_BYTES) continue;
      // Shoppers' photos keep no location or camera data, as photos sent from the storefront don't
      const bytes = stripPhotoMetadata(fetched, type);
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const file = await backend.post<Record<string, any>>("/:files", {
        filename: `imported-${Date.now()}.${type.split("/")[1]}`,
        content_type: type,
        data: { $binary: btoa(binary), $type: "00" },
      });
      if (file?.url) photos.push({ file: { id: file.id, url: file.url, filename: file.filename, content_type: type }, hidden: false });
    } catch {
      // A photo that can't be fetched is left out; the review still imports
    }
  }
  return photos;
}
