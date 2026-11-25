import { loadSettings, readSettings } from "@/lib/settings";
import { backendOf, fail, handle, ipHash, json, readJson, storefrontContext } from "@/lib/swell";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/webp": "webp", "image/png": "png" };
const MAX_BASE64 = 1_000_000; // about 730 KB of image: the block shrinks photos to 1600 px before sending

// One review photo, before the review is sent. The block re-encodes it in the browser, which also drops its location
// and camera data. The file name carries the shopper's address hash, so only they can attach it to their review.
export function POST(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const input = await readJson<{ data?: string; type?: string }>(request, MAX_BASE64 + 200);
    const ext = TYPES[String(input.type)];
    if (!ext) fail("Use a JPEG, WebP or PNG photo.");
    const data = String(input.data || "");
    if (!data || data.length > MAX_BASE64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) fail("That photo is too large or isn't an image.");
    const backend = backendOf(context);
    if (!readSettings(await loadSettings(backend)).photos) fail("Photos are off for this store's reviews.", 403);
    const hash = await ipHash(context);
    if (!hash) fail("Photos can't be added right now.", 400);
    const file = await backend.post<Record<string, any>>("/:files", {
      filename: `hr-${hash.slice(0, 12)}-${Date.now()}.${ext}`,
      content_type: input.type,
      data: { $binary: data, $type: "00" },
    });
    if (!file?.id) fail("That photo couldn't be saved. Please try another.", 500);
    return json({ id: file.id, url: file.url });
  });
}
