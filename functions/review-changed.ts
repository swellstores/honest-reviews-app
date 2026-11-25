import { updateProductRating } from './lib/rating';

export const config: SwellConfig = {
  description: "Keeps the product's rating, review count and star counts up to date",
  model: {
    events: ['review.created', 'review.updated', 'review.deleted'],
  },
};

// Only changes that move the rating: a new or deleted review, or a change of status, stars, product or soft delete
const RATING_FIELDS = ['status', 'rating', 'product_id', 'deleted'];

export default async function (req: SwellRequest) {
  const { data } = req;
  const event = data.$event || {};
  if (event.type === 'review.updated') {
    const changed = event.data || {};
    if (!RATING_FIELDS.some((field) => field in changed)) return;
  }
  if (data.product_id) await updateProductRating(req, data.product_id);
}
