export const config: SwellConfig = {
  description: "Anonymizes a deleted customer's reviews",
  model: {
    events: ['account.deleted'],
  },
};

export default async function (req: SwellRequest) {
  const accountId = req.data.id;
  if (!accountId) return;
  for (let round = 0; round < 50; round++) {
    const result = await req.swell.get('/reviews', { where: { account_id: accountId }, fields: 'id', limit: 100 });
    const ids = (result?.results ?? []).map((r: SwellData) => r.id);
    if (!ids.length) break;
    await Promise.all(
      ids.map((id: string) =>
        req.swell.put(`/reviews/${id}`, { account_id: null, name: 'Former customer', email: null, ip_hash: null, photos: { $set: [] } }),
      ),
    );
  }
}
