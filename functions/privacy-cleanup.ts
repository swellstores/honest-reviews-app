export const config: SwellConfig = {
  description: "Deletes shoppers' address hashes after 60 days",
  cron: { schedule: '17 3 * * *' },
};

const KEEP_MS = 60 * 86_400_000;

export default async function (req: SwellRequest) {
  const before = new Date(Date.now() - KEEP_MS).toISOString();
  for (let round = 0; round < 20; round++) {
    const result = await req.swell.get('/reviews', {
      where: { ip_hash: { $ne: null }, date_created: { $lt: before } },
      fields: 'id',
      limit: 100,
    });
    const ids = (result?.results ?? []).map((r: SwellData) => r.id);
    if (!ids.length) break;
    await Promise.all(ids.map((id: string) => req.swell.put(`/reviews/${id}`, { ip_hash: null })));
  }
  for (let round = 0; round < 20; round++) {
    const result = await req.swell.get('/votes', {
      where: { voter: { $regex: '^ip:' }, date_created: { $lt: before } },
      fields: 'id',
      limit: 100,
    });
    const ids = (result?.results ?? []).map((r: SwellData) => r.id);
    if (!ids.length) break;
    await Promise.all(ids.map((id: string) => req.swell.put(`/votes/${id}`, { voter: `expired:${id}` })));
  }
}
