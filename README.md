# Honest Reviews

Collect, moderate and show product reviews on a Swell store. Honest Reviews is a free app, and an example of how a
Swell app is built today: data models, settings, emails, functions, storefront app blocks, admin pages built with
[Swell UI](https://developers.swell.is/apps/swell-ui), and app components inside the dashboard's own pages.

Version 2.0 is a rebuild. Version 1, the original example with a bundled Next.js storefront, is tagged `v1-legacy`.
2.0 changes the data (guests can review, statuses are shown as Pending / Published / Hidden), so a store running a copy
of version 1 should export its reviews first.

## What it does

**For shoppers**, in any storefront that supports Swell app blocks (Wave themes today), with no theme changes:

- **Product reviews** block: the rating with a bar per star, reviews with photos, "Verified buyer", helpful votes and
  the store's replies, sorting and star filters, and a form to write a review (with up to 4 photos). The merchant's
  review form questions (settings › Review form questions, `frontend/lib/form.ts`) add set-answer questions to the
  form, their answers add up above the reviews, and each answer filters them.
- **Product questions** block: shoppers' questions with the store's answers (a question shows once it is answered),
  and a form to ask one; guests give an email for the answer.
- **Customer reviews page** at `/reviews` (`storefront.pages`, answered by `functions/store-reviews-page.ts`): the
  store's rating and newest reviews, server-rendered in any Wave theme.
- **AI summaries** above a product's reviews, when the merchant turns them on: `functions/summarize-reviews.ts` runs
  every 10 minutes and writes up to 3 due summaries per run (a product with 3 or more reviews and no summary, or at
  least 3 and a fifth more reviews since its last one) through the store's AI gateway (`"ai"` in swell.json), in every
  store language.
- **Photo gallery** block: review photos, the product's on a product page or the store's elsewhere, each opening
  with its review.
- **Featured reviews** block: reviews the store picked, with the store's rating across all products.
- Stars under the product title, on product cards and in search results, where the storefront reads the app's
  `product_rating` declaration (Wave does).
- A "How reviews work" notice generated from the store's settings.
- Every word in the page's language: English, Spanish, French, German, Italian, Portuguese and Dutch are built in
  (`frontend/lib/text.ts`), and merchants can change or translate any of it in the app's settings. Shopper emails
  are sent in the language the review was written in or the order was placed in (the record's `locale`): every phrase
  is a notification field with the same languages built in under `$locale`, which merchants change or translate with
  Translate. The unsubscribe page uses the request's language and the same storefront text.

**For the store**, in the Swell dashboard:

- Products › Reviews: an overview, an inbox to publish or hide reviews (hiding needs a reason from a fixed list, never
  the rating), a panel for each review with replies, featuring and history, CSV import (Judge.me, Shopify Product Reviews,
  Yotpo, Okendo, Stamped, Loox) and export, review requests, Questions to answer or hide shoppers' questions, and Reports (request-to-review conversion and
  reviews and rating by month, `frontend/lib/reports.ts`).
- A Google product reviews feed at `/.swell/apps/honest_reviews/google-reviews` on the storefront, for Merchant Center.
- A Reviews tab on each product and customer page; rating columns in the product list.
- Emails: a new review and a new question (to the store), published and not published (to the reviewer), the answer
  (to the shopper who asked), and one review request per
  fulfilled order, with an optional reminder for products not yet reviewed and an unsubscribe link.

**Trust rules built in:** verified buyers are signed-in customers with an order for the product, or buyers who use the
link in their review request; verified reviews can publish at once and the rest wait for approval; reviews aren't
rewarded; emails about a review go only to addresses from an account or a review request; shoppers' address hashes
are deleted after 60 days, and a deleted customer's reviews, questions, requests and votes are anonymized.

**Upgrading from version 1:** after pushing 2.0, run *Update ratings and older reviews* from the app's settings.

## Project layout

| Path | What it is |
|---|---|
| `swell.json` | The app: its blocks (`storefront.embeds`), its product reviews data source and `product_rating` declaration |
| `models/` | Reviews, helpful votes, review requests; rating fields on products |
| `settings/` | Who can review, when reviews appear, photos, votes, review requests, storefront text (`text` and `labels`) |
| `notifications/` | The seven emails: review requests and reminders, published and not published, answered questions, and the merchant's new review and new question alerts |
| `functions/` | Product ratings, review requests, privacy cleanup |
| `frontend/` | The app's Worker (Vinext): admin pages, `/app-api/storefront/*` (the blocks' backend, reached through the storefront's app proxy), `/app-api/admin/*`, and `public/embed.js` (the blocks) |
| `components/` | The Reviews tabs on the dashboard's product and customer pages |
| `content/` | Where the dashboard shows the app: the Products › Reviews link, tabs and list columns |
| `test/` | Unit tests (`npm test`) |

## Develop

```bash
npm install
npm test
npm run typecheck
swell app push
```

Then install the app on a test store, open Products › Reviews, and add the Product reviews block to a product page in
your storefront editor.

## Use it on a headless storefront

Product ratings are public product fields (`$app.honest_reviews.rating`, `review_count`, `rating_counts`), and
published reviews (without photos or anything private) are readable through the Storefront API at
`/apps/honest_reviews/reviews`. To show the blocks
themselves, host them with `@swell/apps-sdk/blocks` and forward `/.swell/apps/*` on your domain to your Swell
storefront address.

Save your site's address on the storefront in your Swell dashboard. Reviews, votes and questions are accepted only from
that address, so it must match exactly, including `www`, and use https. For a storefront in the test environment,
forward to its own preview address (`<store>--<storefront id>--preview.swell.store`).

## License

MIT. See [LICENSE](LICENSE). To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md).
