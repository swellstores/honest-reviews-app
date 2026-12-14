// Google's product reviews feed (Merchant Center, schema 2.3), which puts a store's stars and reviews in Google Shopping
// and on its product listings. https://www.google.com/shopping/reviews/schema/product/2.3/product_reviews.xsd

export interface FeedReview {
  id: string;
  rating: number;
  title?: string;
  body: string;
  name?: string;
  date: string;
  photos: string[];
  product: { name: string; url: string; sku?: string };
}

// XML text: escaped, without the control characters XML doesn't allow
export function xml(value: string): string {
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// The elements in the order the schema asks for. A review without a name is anonymous, under the store's "Reviewer
// who gave no name" text.
export function reviewXml(r: FeedReview, anonymousName: string): string {
  const reviewer = r.name
    ? `<name>${xml(r.name)}</name>`
    : `<name is_anonymous="true">${xml(anonymousName)}</name>`;
  const ids = r.product.sku ? `<product_ids><skus><sku>${xml(r.product.sku)}</sku></skus></product_ids>` : "";
  return [
    "<review>",
    `<review_id>${xml(r.id)}</review_id>`,
    `<reviewer>${reviewer}</reviewer>`,
    `<review_timestamp>${xml(new Date(r.date).toISOString())}</review_timestamp>`,
    r.title ? `<title>${xml(r.title)}</title>` : "",
    `<content>${xml(r.body)}</content>`,
    `<review_url type="group">${xml(r.product.url)}</review_url>`,
    r.photos.length ? `<reviewer_images>${r.photos.map((u) => `<reviewer_image><url>${xml(u)}</url></reviewer_image>`).join("")}</reviewer_images>` : "",
    `<ratings><overall min="1" max="5">${r.rating}</overall></ratings>`,
    `<products><product>${ids}<product_name>${xml(r.product.name)}</product_name><product_url>${xml(r.product.url)}</product_url></product></products>`,
    "</review>",
  ].join("");
}

export function feedXml(storeName: string, reviews: string[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns:vc="http://www.w3.org/2007/XMLSchema-versioning" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.google.com/shopping/reviews/schema/product/2.3/product_reviews.xsd">',
    "<version>2.3</version>",
    "<aggregator><name>Honest Reviews</name></aggregator>",
    `<publisher><name>${xml(storeName)}</name></publisher>`,
    `<reviews>${reviews.join("\n")}</reviews>`,
    "</feed>",
    "",
  ].join("\n");
}
