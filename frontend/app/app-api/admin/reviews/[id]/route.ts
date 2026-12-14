import { formQuestions } from "@/lib/form";
import { loadSettings } from "@/lib/settings";
import { ADMIN_FIELDS, adminReview, applyAction, parseAction } from "@/lib/admin";
import { REJECT_REASONS, type Review } from "@/lib/reviews";
import { adminContext, appPath, backendOf, fail, handle, json } from "@/lib/swell";

type Params = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: Params) {
  return handle(async () => {
    const { context } = await adminContext(request);
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/.test(id)) fail("Unknown review", 404);
    const backend = backendOf(context);
    const review = await backend.get<Review | null>(`${appPath(context, "reviews")}/${id}`, { fields: ADMIN_FIELDS, expand: "product" });
    if (!review || review.deleted) fail("Unknown review", 404);
    // History names store users by id; the page shows their names
    const userIds = [...new Set((review.history || []).map((h) => h.user_id).filter(Boolean))] as string[];
    const users: Record<string, string> = {};
    await Promise.all(
      userIds.map(async (uid) => {
        const u = await backend.get<{ name?: string; email?: string } | null>(`/:users/${uid}`, { fields: "name,email" }).catch(() => null);
        if (u) users[uid] = u.name || u.email || "A store user";
      }),
    );
    // Its answers to the review form questions, in the store's words
    const answers = formQuestions(await loadSettings(backend))
      .filter((q) => typeof review.answers?.[q.key] === "number" && q.answers[review.answers[q.key]])
      .map((q) => ({ question: q.label, answer: q.answers[review.answers![q.key]] }));
    return json({ review: adminReview(review), users, reasons: REJECT_REASONS, answers });
  });
}

export function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const { context, user } = await adminContext(request);
    const { id } = await params;
    const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!input) fail("Send JSON");
    return json({ review: await applyAction(backendOf(context), context, user.userId, id, parseAction(input)) });
  });
}
