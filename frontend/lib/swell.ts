import {
  isStorefrontRequest,
  requireStoreUser,
  SwellBackendAPI,
  SwellError,
  verifySwellContext,
  type StoreUser,
  type SwellRequestContext,
} from "@swell/apps-sdk";
import { EN, type TextKey } from "./text";

// Every request reaches this app through Swell with a signed Swell-Context. Verify it once per request and pass the
// result on; it is server-only (it holds the app's access token).
export async function contextOf(request: Request): Promise<SwellRequestContext> {
  if (request.headers.get("Swell-Context") === null) {
    throw new SwellError("Not connected to a store. Run `swell app dev` from the app folder.", {
      status: 401,
      code: "invalid_swell_context",
    });
  }
  return verifySwellContext(request.headers);
}

// A shopper's storefront page, through the app proxy (/.swell/apps/honest_reviews/...). Public: it proves the store
// and storefront, not a person. accountId is the signed-in customer, if any.
export async function storefrontContext(request: Request): Promise<SwellRequestContext> {
  const context = await contextOf(request);
  if (!isStorefrontRequest(context)) throw new SwellError("Storefront requests only", { status: 403, code: "forbidden" });
  return context;
}

// A store user: the app's pages in the dashboard, or its fields on the dashboard's product and customer pages.
export async function adminContext(request: Request): Promise<{ context: SwellRequestContext; user: StoreUser }> {
  const context = await contextOf(request);
  if (context.surface === "storefront") throw new SwellError("Store users only", { status: 403, code: "forbidden" });
  return { context, user: requireStoreUser(context) };
}

export function backendOf(context: SwellRequestContext) {
  return new SwellBackendAPI({ context });
}

// The app's own collections, e.g. /apps/honest_reviews/reviews
export function appPath(context: SwellRequestContext, collection: string) {
  return `/apps/${context.appId}/${collection}`;
}

export function json(body: unknown, status = 200, cacheControl = "private, no-store") {
  return Response.json(body, { status, headers: { "Cache-Control": cacheControl } });
}

// Route handlers wrap their work in this: Swell's errors become their status with a message the page can show;
// anything else is logged and answered with a general message.
export async function handle(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof SwellError) {
      const status = error.code === "store_user_required" ? 401 : error.status && error.status >= 400 ? error.status : 500;
      if (status >= 500) console.error(error);
      // A write the store's own rules refused carries a map of fields to messages, not words for a person
      const body = error.body as Record<string, { message?: unknown }> | undefined;
      const refused = body && typeof body === "object" && !("error" in body) ? Object.values(body)[0] : undefined;
      const message = refused ? (typeof refused?.message === "string" ? refused.message : "Check what you entered and try again.") : error.message;
      // code: a storefront text key, which the blocks show in the shopper's language instead of the English message
      const code = typeof error.code === "string" && Object.hasOwn(EN, error.code) ? error.code : undefined;
      return json({ error: status >= 500 ? "Something went wrong. Please try again." : message, ...(code ? { code } : {}) }, status);
    }
    console.error(error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}

// textKey: the storefront text that says this to a shopper (lib/text.ts), sent as the answer's code
export function fail(message: string, status = 400, textKey?: TextKey): never {
  throw new SwellError(message, { status, code: textKey ?? "invalid_request" });
}

// Storefront writes must be JSON: a page on another site can't send that without a preflight the proxy never
// answers, so a forged form can't post as the shopper (the proxy attaches the shopper's account).
export async function readJson<T = Record<string, unknown>>(request: Request, maxBytes = 64_000): Promise<T> {
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().startsWith("application/json")) fail("Send JSON", 415);
  const text = await request.text();
  if (text.length > maxBytes) fail("Request is too large", 413);
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) fail("Send a JSON object");
    return value as T;
  } catch (error) {
    if (error instanceof SwellError) throw error;
    fail("Send valid JSON");
  }
}

export async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

// A shopper's address, hashed with the store id so it can't be matched across stores. Kept 60 days.
export async function ipHash(context: SwellRequestContext): Promise<string | null> {
  return context.clientIp ? sha256(`${context.storeId}:${context.clientIp}`) : null;
}
