import { listQuestions, type Question } from "@/lib/questions";
import { cleanText } from "@/lib/reviews";
import { adminContext, appPath, backendOf, fail, handle, json } from "@/lib/swell";

const STATUSES = ["submitted", "answered", "hidden"] as const;

export function GET(request: Request) {
  return handle(async () => {
    const { context } = await adminContext(request);
    const url = new URL(request.url);
    const status = STATUSES.find((s) => s === url.searchParams.get("status")) ?? "submitted";
    const page = Math.min(500, Math.max(1, Number(url.searchParams.get("page")) || 1));
    return json(await listQuestions(backendOf(context), context, status, page));
  });
}

// One question: answer it (which publishes it and, the first time, emails the shopper), change the answer, hide it,
// show it again, or delete it
export function POST(request: Request) {
  return handle(async () => {
    const { context, user } = await adminContext(request);
    const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const id = String(input?.id || "");
    if (!/^[a-f0-9]{24}$/.test(id)) fail("Unknown question", 404);
    const backend = backendOf(context);
    const path = `${appPath(context, "questions")}/${id}`;
    const question = await backend.get<Question | null>(path, { fields: "id,status,answer,date_answered" });
    if (!question) fail("Unknown question", 404);

    switch (input?.action) {
      case "answer": {
        const body = cleanText(input.body, 5000);
        if (!body) fail("Write an answer.");
        await backend.put(path, {
          status: "answered",
          published: true,
          answer: { body, user_id: user.userId },
          ...(question.date_answered ? {} : { date_answered: new Date().toISOString() }),
        });
        return json({ status: "answered" });
      }
      case "hide":
        await backend.put(path, { status: "hidden", published: false });
        return json({ status: "hidden" });
      case "restore": {
        const answered = Boolean(question.answer?.body);
        await backend.put(path, { status: answered ? "answered" : "submitted", published: answered });
        return json({ status: answered ? "answered" : "submitted" });
      }
      case "delete":
        await backend.delete(path);
        return json({ status: "deleted" });
      default:
        fail("Unknown action");
    }
  });
}
