export const config: SwellConfig = {
  description: 'Sends a scheduled review request when it is due, unless the buyer unsubscribed, and schedules its reminder',
  model: {
    events: ['review-request.created', 'review-request.updated'],
    conditions: { status: 'scheduled' },
    schedule: { formula: 'date_scheduled' },
  },
};

export default async function (req: SwellRequest) {
  const request = req.data;
  const settings = await req.swell.settings();
  const skip = (skipped_reason: string) =>
    req.swell.put(`/review-requests/${request.id}`, { status: 'skipped', skipped_reason });

  if (!settings?.requests?.enabled) return skip('Review requests were turned off');
  if (request.account_id) {
    const account = await req.swell.get(`/accounts/${request.account_id}`, { fields: '$app' });
    if (account?.$app?.[req.appId as string]?.requests_optout) return skip('The buyer unsubscribed');
  }
  // Setting status to sent fires the "sent" event, which sends the Review request email. With reminders on, the one
  // reminder is scheduled now (reminder-due sends it).
  const now = Date.now();
  const days = Number(settings.requests.reminder_days);
  const reminder = settings.requests.reminder
    ? {
        reminder_status: 'scheduled',
        date_reminder_scheduled: new Date(now + (Number.isInteger(days) && days >= 1 && days <= 30 ? days : 7) * 86_400_000).toISOString(),
      }
    : {};
  await req.swell.put(`/review-requests/${request.id}`, { status: 'sent', date_sent: new Date(now).toISOString(), ...reminder });
}
