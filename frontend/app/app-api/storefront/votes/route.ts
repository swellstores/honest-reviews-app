import { loadSettings, readSettings } from "@/lib/settings";
import { appPath, backendOf, fail, handle, json, readJson, sha256, storefrontContext } from "@/lib/swell";

// "Helpful": one vote per customer, or per shopper address for guests, per review
export function POST(request: Request) {
  return handle(async () => {
    const context = await storefrontContext(request);
    const { review } = await readJson<{ review?: string }>(request, 1000);
    if (typeof review !== "string" || !/^[a-f0-9]{24}$/.test(review)) fail("Unknown review");
    const backend = backendOf(context);
    if (!readSettings(await loadSettings(backend)).helpfulVotes) fail("Helpful votes are off", 403);

    const reviews = appPath(context, "reviews");
    const found = await backend.get<{ id: string; status: string; deleted?: boolean } | null>(`${reviews}/${review}`, { fields: "id,status,deleted" });
    if (!found || found.status !== "approved" || found.deleted) fail("Unknown review", 404);

    const voter = context.accountId
      ? `account:${context.accountId}`
      : context.clientIp
        ? `ip:${await sha256(`${context.storeId}:${context.clientIp}:${review}`)}`
        : null;
    if (!voter) fail("Sign in to vote", 401);

    const votes = appPath(context, "votes");
    const existing = await backend.get(`${votes}/:last`, { review_id: review, voter, fields: "id" });
    if (!existing) await backend.post(votes, { review_id: review, voter }).catch(() => null);
    const counted = await backend.get<{ count: number }>(votes, { where: { review_id: review }, limit: 1, fields: "id" });
    const helpful = counted?.count ?? 0;
    await backend.put(`${reviews}/${review}`, { helpful_count: helpful });
    return json({ helpful, voted: true });
  });
}
