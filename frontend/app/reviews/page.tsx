import { NotConnected } from "@/components/admin/bits";
import Inbox from "@/components/admin/inbox";
import { listQueryFrom, listReviews } from "@/lib/admin";
import { pageAdmin } from "@/lib/page";
import { findProduct } from "@/lib/reviews";
import { appPath } from "@/lib/swell";

type Search = Record<string, string | string[] | undefined>;

// All reviews: the list for the filters in the address, rendered on the server. Opens on Pending when something is
// waiting, else on All.
export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const admin = await pageAdmin();
  if (!admin) return <NotConnected />;
  const { backend, context } = admin;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }

  const reviews = appPath(context, "reviews");
  const count = (where: Record<string, unknown>) =>
    backend.get<{ count: number }>(reviews, { where: { deleted: { $ne: true }, ...where }, limit: 1, fields: "id" }).then((r) => r?.count ?? 0);
  const countsPromise = Promise.all([count({ status: "submitted" }), count({ status: "approved" }), count({ status: "rejected" })]);

  let status = params.get("status") || "";
  if (!["submitted", "approved", "rejected", "all"].includes(status)) {
    status = params.has("product") || params.has("account") ? "all" : (await countsPromise)[0] > 0 ? "submitted" : "all";
  }
  params.set("status", status);
  const query = listQueryFrom(params);
  const [list, [submitted, approved, rejected], product] = await Promise.all([
    listReviews(backend, context, query),
    countsPromise,
    query.product ? findProduct(backend, context, query.product) : null,
  ]);

  return (
    <Inbox
      list={list}
      counts={{ submitted, approved, rejected, all: submitted + approved + rejected }}
      status={status}
      product={product ? { id: product.id, name: product.name } : null}
    />
  );
}
