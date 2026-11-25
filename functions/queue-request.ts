import { queueRequest } from './lib/requests';

export const config: SwellConfig = {
  description: 'Schedules a review request for one fulfilled order now (the admin page\'s "Ask recent buyers")',
  route: { public: false, methods: ['post'] },
};

export async function post(req: SwellRequest) {
  const orderId = String(req.data?.order_id || '');
  if (!/^[a-f0-9]{24}$/.test(orderId)) throw new SwellError('Unknown order', { status: 400 });
  return { result: await queueRequest(req, orderId, { now: req.data?.now === true }) };
}
