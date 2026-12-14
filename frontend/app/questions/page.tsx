import { NotConnected } from "@/components/admin/bits";
import Questions from "@/components/admin/questions";
import { listQuestions, type Question } from "@/lib/questions";
import { pageAdmin } from "@/lib/page";
import { appPath } from "@/lib/swell";

type Search = Record<string, string | string[] | undefined>;
const STATUSES: Question["status"][] = ["submitted", "answered", "hidden"];

// Questions shoppers asked, for the status in the address (Waiting by default), rendered on the server
export default async function QuestionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const admin = await pageAdmin();
  if (!admin) return <NotConnected />;
  const { backend, context } = admin;
  const search = await searchParams;
  const status = STATUSES.find((s) => s === search.status) ?? "submitted";
  const page = Math.min(500, Math.max(1, Number(search.page) || 1));
  const path = appPath(context, "questions");
  const count = (s: string) => backend.get<{ count: number }>(path, { where: { status: s }, limit: 1, fields: "id" }).then((r) => r?.count ?? 0);
  const [list, ...counts] = await Promise.all([listQuestions(backend, context, status, page), ...STATUSES.map(count)]);
  return <Questions list={list} counts={Object.fromEntries(STATUSES.map((s, i) => [s, counts[i]]))} status={status} />;
}
