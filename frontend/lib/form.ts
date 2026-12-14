// Questions in the review form (settings › Review form questions): a few questions with set answers, such as how a
// product fits. A review keeps its answers as {question key: answer number}; the key is the question's wording in the
// store's language, so a translation or a reworded answer keeps earlier reviews' answers, and a reworded question starts
// over. The words shown come from the page's language: Swell answers a settings read in a language row by row.

type Raw = Record<string, any>;

export interface FormQuestion {
  key: string;
  label: string;
  answers: string[];
  tags: string[];
}

const MAX_QUESTIONS = 5;
const lines = (s: unknown) =>
  typeof s === "string"
    ? s
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 6)
    : [];

export function questionKey(label: string) {
  return (
    label
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "question"
  );
}

// The store's questions, with the page language's words where the merchant translated them
export function formQuestions(raw: Raw | null | undefined, locale?: string | null): FormQuestion[] {
  const own: Raw[] = Array.isArray(raw?.form?.questions) ? raw!.form.questions : [];
  const translated: Raw[] = (locale && raw?.$locale?.[locale]?.form?.questions) || [];
  const out: FormQuestion[] = [];
  const seen = new Set<string>();
  own.forEach((q, i) => {
    const label = typeof q?.label === "string" ? q.label.trim() : "";
    const answers = lines(q?.answers);
    if (!label || answers.length < 2 || out.length >= MAX_QUESTIONS) return;
    const key = questionKey(label);
    if (seen.has(key)) return;
    seen.add(key);
    const t = translated[i];
    const tLabel = typeof t?.label === "string" && t.label.trim() ? t.label.trim() : label;
    const tAnswers = lines(t?.answers);
    out.push({
      key,
      label: tLabel,
      // A translation with another number of answers can't be matched line by line: then the store's words
      answers: tAnswers.length === answers.length ? tAnswers : answers,
      tags: Array.isArray(q?.tags) ? q.tags.filter((x: unknown) => typeof x === "string" && x.trim()).map((x: string) => x.trim().toLowerCase()) : [],
    });
  });
  return out;
}

// The questions asked about a product: those for every product, and those tagged with one of the product's tags
export function questionsFor(questions: FormQuestion[], productTags: unknown): FormQuestion[] {
  const tags = new Set((Array.isArray(productTags) ? productTags : []).map((t) => String(t).trim().toLowerCase()));
  return questions.filter((q) => !q.tags.length || q.tags.some((t) => tags.has(t)));
}

// A shopper's answers, kept only for the product's questions and their answers
export function cleanAnswers(input: unknown, questions: FormQuestion[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (!input || typeof input !== "object") return out;
  for (const q of questions) {
    const n = Number((input as Raw)[q.key]);
    if (Number.isInteger(n) && n >= 0 && n < q.answers.length) out[q.key] = n;
  }
  return out;
}

// A filter from the page address, "key:answer", checked against the product's questions
export function answerFilter(value: string | null, questions: FormQuestion[]): { key: string; answer: number } | null {
  const m = /^([a-z0-9_]{1,40}):(\d)$/.exec(value || "");
  if (!m) return null;
  const q = questions.find((x) => x.key === m[1]);
  const answer = Number(m[2]);
  return q && answer < q.answers.length ? { key: q.key, answer } : null;
}
