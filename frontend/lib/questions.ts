import type { SwellBackendAPI, SwellRequestContext } from "@swell/apps-sdk";
import { reviewerName } from "./reviews";
import { appPath } from "./swell";

// Shoppers' questions about a product, shown once the store answers them (status answered, published).
export interface Question {
  id: string;
  product_id: string;
  product?: { id: string; name?: string; slug?: string; images?: { file?: { url?: string } }[] };
  account_id?: string | null;
  body: string;
  name?: string | null;
  email?: string | null;
  url?: string | null;
  status: "submitted" | "answered" | "hidden";
  published?: boolean;
  answer?: { body?: string; user_id?: string } | null;
  date_answered?: string | null;
  date_created?: string;
  locale?: string;
}

export const PUBLIC_QUESTION_FIELDS = "id,body,name,answer,date_answered";

// What shoppers may see of a question: never the email, account or page address
export function publicQuestion(q: Question) {
  return { id: q.id, body: q.body, name: reviewerName(q.name), answer: q.answer?.body || "", date: q.date_answered || null };
}

export async function listAnswered(backend: SwellBackendAPI, context: SwellRequestContext, productId: string, page: number, limit: number) {
  const result = await backend.get<{ count: number; results: Question[] }>(appPath(context, "questions"), {
    where: { product_id: productId, published: true },
    sort: "date_answered desc",
    fields: PUBLIC_QUESTION_FIELDS,
    limit,
    page,
  });
  const count = result?.count ?? 0;
  return { questions: (result?.results ?? []).map(publicQuestion), count, page, pages: Math.max(1, Math.ceil(count / limit)) };
}

// The dashboard's list: one status, newest first (waiting questions oldest first, so none is left behind)
export async function listQuestions(backend: SwellBackendAPI, context: SwellRequestContext, status: Question["status"], page: number) {
  const limit = 25;
  const result = await backend.get<{ count: number; results: Question[] }>(appPath(context, "questions"), {
    where: { status },
    sort: status === "submitted" ? "date_created asc" : status === "answered" ? "date_answered desc" : "date_created desc",
    fields: "id,product_id,body,name,email,status,answer,date_answered,date_created,account_id",
    expand: "product",
    limit,
    page,
  });
  const count = result?.count ?? 0;
  return {
    questions: (result?.results ?? []).map((q) => ({
      id: q.id,
      body: q.body,
      name: reviewerName(q.name),
      email: q.email || "",
      status: q.status,
      answer: q.answer?.body || "",
      date: q.date_created || null,
      dateAnswered: q.date_answered || null,
      product: q.product ? { id: q.product.id, name: q.product.name || "", image: q.product.images?.[0]?.file?.url ?? null } : null,
    })),
    count,
    page,
    pages: Math.max(1, Math.ceil(count / limit)),
  };
}
export type AdminQuestions = Awaited<ReturnType<typeof listQuestions>>;
