export const config: SwellConfig = {
  description: "Deletes shoppers' address hashes after 60 days, and photos uploaded but never used after a day",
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
    const result = await req.swell.get('/questions', {
      where: { ip_hash: { $ne: null }, date_created: { $lt: before } },
      fields: 'id',
      limit: 100,
    });
    const ids = (result?.results ?? []).map((r: SwellData) => r.id);
    if (!ids.length) break;
    await Promise.all(ids.map((id: string) => req.swell.put(`/questions/${id}`, { ip_hash: null })));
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
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  for (let round = 0; round < 20; round++) {
    const result = await req.swell.get('/photo-uploads', { where: { date_created: { $lt: dayAgo } }, fields: 'id, file_id, used', limit: 100 });
    const list = result?.results ?? [];
    if (!list.length) break;
    await Promise.all(
      list.map(async (u: SwellData) => {
        if (!u.used && u.file_id) await req.swell.delete(`/:files/${u.file_id}`, {}).catch(() => null);
        await req.swell.delete(`/photo-uploads/${u.id}`, {});
      }),
    );
  }
}
