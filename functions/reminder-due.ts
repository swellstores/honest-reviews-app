export const config: SwellConfig = {
  description: "Sends a review request's one reminder when it is due, for the products the buyer hasn't reviewed",
  model: {
    events: ['review-request.updated'],
    conditions: { reminder_status: 'scheduled' },
    schedule: { formula: 'date_reminder_scheduled' },
  },
};

export default async function (req: SwellRequest) {
  const request = req.data;
  const path = `/review-requests/${request.id}`;
  const settings = await req.swell.settings();
  const skip = (reminder_skipped_reason: string, more: object = {}) =>
    req.swell.put(path, { ...more, reminder_status: 'skipped', reminder_skipped_reason });

  if (!settings?.requests?.enabled || !settings.requests.reminder) return skip('Reminders were turned off');
  // A deleted customer's requests lose their email address
  if (!request.email) return skip('The buyer has no email address');
  if (request.account_id) {
    const account = await req.swell.get(`/accounts/${request.account_id}`, { fields: '$app' });
    if (account?.$app?.[req.appId as string]?.requests_optout) return skip('The buyer unsubscribed');
  }

  // Products reviewed since the request, from its link or not (signed in, or as a guest with the same email)
  const items: SwellData[] = request.items ?? [];
  const ids = items.map((i) => i.product_id).filter(Boolean);
  const who = request.account_id ? { $or: [{ account_id: request.account_id }, { email: request.email }] } : { email: request.email };
  const done = ids.length
    ? await req.swell.get('/reviews', { where: { product_id: { $in: ids }, deleted: { $ne: true }, ...who }, fields: 'product_id', limit: 100 })
    : null;
  const reviewed = new Set((done?.results ?? []).map((r: SwellData) => String(r.product_id)));
  const marked = items.map((i) => (reviewed.has(String(i.product_id)) ? { ...i, reviewed: true } : i));
  if (marked.every((i) => i.reviewed)) return skip('Every product was reviewed', { items: { $set: marked } });

  // Setting reminder_status to sent fires the "reminded" event, which sends the Review reminder email (it lists only
  // the products not reviewed)
  await req.swell.put(path, { items: { $set: marked }, reminder_status: 'sent', date_reminder_sent: new Date().toISOString() });
}
