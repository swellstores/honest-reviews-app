import { updateProductRating } from './lib/rating';

export const config: SwellConfig = {
  description: "Keeps the product's rating, review count and star counts up to date",
  model: {
    events: ['review.created', 'review.updated', 'review.deleted'],
  },
};

// Only changes that move the rating: a new or deleted review, or a change of what's published, stars or product
const RATING_FIELDS = ['published', 'rating', 'product_id'];

export default async function (req: SwellRequest) {
  const { data } = req;
  const event = data.$event || {};
  // The import rates each product once per batch of rows
  if (event.type === 'review.created' && data.source === 'import') return;
  if (event.type === 'review.updated') {
    const changed = event.data || {};
    if (!RATING_FIELDS.some((field) => field in changed)) return;
  }
  if (data.product_id) await updateProductRating(req, data.product_id);
}
