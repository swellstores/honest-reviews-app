export const config: SwellConfig = {
  description: "Anonymizes a deleted customer: their reviews, questions, review requests and helpful votes",
  model: {
    events: ['account.deleted'],
  },
};

// The deleted event carries the whole record, so the email is still known. Guest reviews written with the same email
// are anonymized too.
export default async function (req: SwellRequest) {
  const accountId = req.data.id;
  if (!accountId) return;
  const email = String(req.data.email || '').toLowerCase();
  const who = email ? { $or: [{ account_id: accountId }, { email }] } : { account_id: accountId };
  await eachPage(req, '/reviews', who, async (id, record) => {
    // The photos' files go too, so their addresses stop working
    for (const p of record.photos ?? []) if (p?.file?.id) await req.swell.delete(`/:files/${p.file.id}`, {}).catch(() => null);
    return req.swell.put(`/reviews/${id}`, {
      account_id: null,
      name: null,
      email: null,
      email_confirmed: false,
      ip_hash: null,
      photos: { $set: [] },
      history: { $push: { action: 'anonymized', date: new Date().toISOString() } },
    });
  });
  await eachPage(req, '/questions', who, (id) => req.swell.put(`/questions/${id}`, { account_id: null, name: null, email: null, url: null, ip_hash: null }));
  await eachPage(req, '/review-requests', who, (id) => req.swell.put(`/review-requests/${id}`, { account_id: null, email: null, first_name: null }));
  await eachPage(req, '/votes', { voter: `account:${accountId}` }, (id) => req.swell.put(`/votes/${id}`, { voter: `expired:${id}` }));
}

// Runs a change on every record matching `where`, 100 at a time; the change must make the record stop matching
async function eachPage(req: SwellRequest, path: string, where: object, change: (id: string, record: SwellData) => Promise<unknown>) {
  for (let round = 0; round < 50; round++) {
    const result = await req.swell.get(path, { where, fields: 'id,photos', limit: 100 });
    const list: SwellData[] = result?.results ?? [];
    if (!list.length) break;
    await Promise.all(list.map((r) => change(r.id, r)));
  }
}
