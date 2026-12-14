import { updateProductRating } from './lib/rating';

// The async review.updated event says only which product a review is on now, so review-changed rates that one.
// This hook runs inside the write that moves a review to another product, where the record from before the write
// ($record) still names the product it left, and rates that one again too.
export const config: SwellConfig = {
  description: 'Keeps the rating of the product a review moved away from up to date',
  model: {
    events: ['after:review.moved'],
  },
};

export default async function (req: SwellRequest) {
  const from = req.data.$record?.product_id;
  if (from && from !== req.data.product_id) await updateProductRating(req, from);
}
