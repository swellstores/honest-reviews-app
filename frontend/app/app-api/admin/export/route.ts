import { ADMIN_FIELDS } from "@/lib/admin";
import { toCsv } from "@/lib/csv";
import { formQuestions } from "@/lib/form";
import { EXPORT_HEADERS } from "@/lib/import-format";
import type { Review } from "@/lib/reviews";
import { loadSettings } from "@/lib/settings";
import { adminContext, appPath, backendOf, handle } from "@/lib/swell";

// Every review (not deleted) as CSV, in the columns the import reads, then one column per review form question with
// the answer in the store's words
export function GET(request: Request) {
  return handle(async () => {
    const { context } = await adminContext(request);
    const backend = backendOf(context);
    const questions = formQuestions(await loadSettings(backend));
    const rows: (string | number | boolean | null)[][] = [[...EXPORT_HEADERS, ...questions.map((q) => q.label)]];
    for (let page = 1; page <= 100; page++) {
      const result = await backend.get<{ results: Review[]; count: number }>(appPath(context, "reviews"), {
        where: { deleted: { $ne: true } },
        sort: "date_created asc",
        fields: `${ADMIN_FIELDS},import_ref`,
        expand: "product",
        limit: 500,
        page,
      });
      const list = result?.results ?? [];
      for (const r of list) {
        rows.push([
          r.id,
          r.product_id,
          r.product?.slug ?? "",
          r.product?.name ?? "",
          r.rating,
          r.title ?? "",
          r.body,
          r.name ?? "",
          r.email ?? "",
          r.date_published || r.date_created || "",
          r.verified_buyer ? "yes" : "no",
          r.status === "approved" ? "published" : r.status === "rejected" ? "hidden" : "pending",
          r.rejected_reason ?? "",
          r.reply?.body ?? "",
          r.reply?.date ?? "",
          (r.photos || []).filter((p) => !p.hidden && p.file?.url).map((p) => p.file!.url).join(" "),
          r.helpful_count ?? 0,
          r.featured ? "yes" : "no",
          r.employee ? "yes" : "no",
          r.source ?? "form",
          ...questions.map((q) => {
            const n = r.answers?.[q.key];
            return typeof n === "number" ? (q.answers[n] ?? "") : "";
          }),
        ]);
      }
      if (list.length < 500) break;
    }
    const date = new Date().toISOString().slice(0, 10);
    return new Response(toCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="reviews-${date}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}
