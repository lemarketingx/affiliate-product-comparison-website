# FIT pilot (robot-vacuum maintenance accessories)

> Superseded 2026-12-06 by the public TACHLES FIT engine: see `docs/TACHLES-FIT.md`.

Status 2026-12-02: private. `/fit` returns a real 404 in production for anyone who is not an
allowlisted admin (`proxy.ts`), is `noindex, nofollow`, and is not linked from the sitemap,
navigation or any page.

## How a purchase option reaches a shopper
1. **Manufacturer reference** in `lib/preflight/accessory-fit.ts` (`accessoryGroups`): brand,
   exact models, accessory kind, official source URL, part number only when the manufacturer
   publishes one. Device model codes (e.g. `B106GL` = Xiaomi S10) are never part numbers.
2. **Import**: the FIT search terms live in `lib/dealpilot/categories.ts` (category `home`).
   `dp_next_terms` runs never-run terms first, so the first discover after deploy searches them
   (`/admin/catalog` → run "discover", or the daily cron). Third-party parts are stored as
   `rejected: brand` with their `sku_id`, price, sales and link status.
3. **Review** (human): for a candidate row, open the listing with
   `https://he.aliexpress.com/item/<product_id>.html?sku_id=<sku_id>` and confirm
   - the variant that `sku_id` selects (name, contents) and that it is the accessory kind,
   - the exact model in the seller's compatibility list/photos (not just the title),
   - original vs compatible part, live affiliate link, real image, ≥ 500 reported sales.
4. **Approve** by adding an entry to `reviewedCompatibleListings` (pull request):
   `{ skuId, brand, model, query, origin, variantLabel, reviewedAt, evidence }` — one entry per
   exact model. Tests reject entries for models/kinds the manufacturer reference does not cover.
5. **Publish**: the next discover run that sees the listing again re-evaluates it; the brand
   rule is waived only for that product id **and** SKU. Exhausted terms reset after 7 days.
6. **Show**: FIT shows only `verifiedOffers` — reviewed for this exact model and kind, stored
   price belongs to the reviewed SKU, current ILS price, affiliate link. If the price job later
   returns another SKU, the offer disappears until it is reviewed again. The variant name is shown
   next to the price on FIT and on the product page.

Part-number text matches in the published catalog appear to admins only, as a review list.

## Launch gate (admin view on /fit shows it)
A model may be public only with ≥ 2 verified purchase options. Launch with the models that pass
(start with 3), then remove the production gate in `proxy.ts` and `app/fit/page.tsx`, and decide
on indexing separately.
