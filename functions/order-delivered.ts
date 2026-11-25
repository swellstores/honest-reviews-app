import { queueRequest } from './lib/requests';

export const config: SwellConfig = {
  description: 'Schedules one review request when an order is completely fulfilled',
  model: {
    events: ['order.updated'],
    conditions: { delivered: true },
  },
};

export default async function (req: SwellRequest) {
  await queueRequest(req, req.data.id);
}
