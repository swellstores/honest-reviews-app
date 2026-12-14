import { loadSettings, storeLocale, withTranslations } from "@/lib/settings";
import { appPath, backendOf, handle, storefrontContext } from "@/lib/swell";
import { storefrontText, unsubscribeLocale } from "@/lib/text";

// The "Don't send me review requests" link in review request emails: a page with one button, so link checkers that
// open every link don't unsubscribe anyone. In the language the request was sent in, with the merchant's Storefront
// text.
const escape = (value: string) =>
  value.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const page = (lang: string, title: string, body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title>
<style>body{font:16px/1.5 system-ui,-apple-system,sans-serif;color:#1a1a1a;background:#fafaf9;margin:0;display:grid;place-items:center;min-height:100vh}main{max-width:420px;padding:32px;background:#fff;border:1px solid #e7e5e4;border-radius:12px}h1{font-size:20px;margin:0 0 12px}button{font:inherit;padding:10px 16px;border:0;border-radius:8px;background:#1a1a1a;color:#fff;cursor:pointer}</style>
</head><body><main><h1>${escape(title)}</h1>${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } },
  );

async function findByToken(request: Request, token: string | null) {
  const context = await storefrontContext(request);
  const backend = backendOf(context);
  if (!token || !/^[a-f0-9]{48}$/.test(token)) return { context, backend, found: null };
  const found = await backend.get<{ id: string; account_id?: string; status: string; reminder_status?: string; locale?: string } | null>(
    `${appPath(context, "review-requests")}/:last`,
    { token, fields: "id,account_id,status,reminder_status,locale" },
  );
  return { context, backend, found };
}

async function wordsFor(request: Request, { context, backend, found }: Awaited<ReturnType<typeof findByToken>>) {
  const [raw, ownLocale] = await Promise.all([loadSettings(backend), storeLocale(backend, context.storeId)]);
  const locale = unsubscribeLocale(found?.locale, request.headers.get("accept-language"), ownLocale);
  const { lang, text } = storefrontText(await withTranslations(backend, context.appId, raw, locale, ownLocale), locale, ownLocale);
  return { lang, t: text };
}

export function GET(request: Request) {
  return handle(async () => {
    const token = new URL(request.url).searchParams.get("t");
    const lookup = await findByToken(request, token);
    const { found } = lookup;
    const { lang, t } = await wordsFor(request, lookup);
    if (!found) return page(lang, t.unsubscribe_expired_title, `<p>${escape(t.unsubscribe_expired_body)}</p>`, 404);
    return page(
      lang,
      t.unsubscribe_title,
      `<p>${escape(t.unsubscribe_body)}</p><form method="post"><input type="hidden" name="t" value="${token}"><button type="submit">${escape(t.unsubscribe_button)}</button></form>`,
    );
  });
}

export function POST(request: Request) {
  return handle(async () => {
    const form = await request.formData().catch(() => null);
    const token = String(form?.get("t") || new URL(request.url).searchParams.get("t") || "");
    const lookup = await findByToken(request, token);
    const { context, backend, found } = lookup;
    const { lang, t } = await wordsFor(request, lookup);
    if (!found) return page(lang, t.unsubscribe_expired_title, `<p>${escape(t.unsubscribe_expired_body)}</p>`, 404);
    if (found.account_id) {
      await backend.put(`/accounts/${found.account_id}`, { $app: { [context.appId]: { requests_optout: true } } });
    }
    if (found.status === "scheduled") {
      await backend.put(`${appPath(context, "review-requests")}/${found.id}`, { status: "skipped", skipped_reason: "The buyer unsubscribed" });
    }
    if (found.reminder_status === "scheduled") {
      await backend.put(`${appPath(context, "review-requests")}/${found.id}`, { reminder_status: "skipped", reminder_skipped_reason: "The buyer unsubscribed" });
    }
    return page(lang, t.unsubscribed_title, `<p>${escape(t.unsubscribed_body)}</p>`);
  });
}
