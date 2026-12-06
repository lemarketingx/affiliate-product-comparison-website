# TACHLES FIT: accessories by exact model

Public at `/fit` (replaces the private pilot in `docs/FIT-PILOT.md`). Robot vacuums: Roborock, Dreame, Xiaomi.
Kinds: filters, main brushes, side brushes, mops, dust bags, maintenance kits, spare parts.

## Data flow
1. **Candidates** (`dp_fit_candidates`): AliExpress rows that are published, or rejected only for `brand`/`sales`,
   with >= 100 orders (owner decision 2026-12-06), an affiliate link and an ILS price, matching a brand + accessory
   prefilter; plus KSP offers refreshed within `DEALPILOT_OFFER_PAUSE_DAYS`.
2. **Classification** (`lib/fit/match.ts`, pure): accessory kind, exact models, origin. Longest model name wins and a
   following variant word/number rejects the match (S7 ≠ S7 MaxV, Q Revo ≠ Qrevo 5AE). Models belong to the brand named
   before them. Devices, liquids, batteries and non-vacuum items are excluded.
3. **Levels**: `verified` = manufacturer part number (from `lib/preflight/accessory-fit.ts`) for the matching kind, or an
   admin approval; `possible` = the seller names the model; anything else is not shown.
4. **Storage**: `dp_fit_matches` (re-synced after the daily discover cron and after each admin decision) puts FIT items
   in the 4-hourly price re-check queue (`dp_due_for_price`). `dp_fit_decisions` holds admin approve/reject/correct.
5. **Pages**: `/fit` (finder), `/fit/{brand}`, `/fit/{brand}/{model}`, `/fit/{brand}/{model}/{kind}`,
   `/fit/accessories/{kind}`. Unknown values are a real 404 and the finder is a real 307 (`lib/fit/route.ts` in `proxy.ts`).
   A model page is indexed only with >= 3 products; it carries Breadcrumb, CollectionPage and FAQ JSON-LD.
6. **Purchase**: `/go/{id}?placement=fit&model=…&kind=…` → stored affiliate link only. KSP via `/go/ksp/{id}`.

Shoppers see only listings with a current price (owner decision 2026-12-06); the admin sees all.

## Measurement (`dp_fit_events`, `dp_click_events`)
Anonymous daily counts: page views, model searches, zero-result searches, "my model is missing" text (letters/digits,
<= 40 chars), clicks by model and kind (`/go/fit/{model}/{kind}`). Revenue is shown only from verified commission reports;
there is none per model today.

## Admin (`/admin/fit`)
Status counts, sync now, search/click stats, review queue (possible matches), accessories without a model (with
unresolved mentions), manual decisions (clear), brand/model/kind coverage. Brands, models and kinds are code
(`lib/fit/reference.ts`, one line each, covered by tests), not database rows.

## Adding a brand, model or kind
Add it to `lib/fit/reference.ts` (aliases, model names, kind regex), add a test title in `tests/fit-match.test.mjs`,
run `npm test`. New candidate rows need search terms in `lib/dealpilot/categories.ts`.

## Limits
- Real titles rarely carry manufacturer part numbers, so most matches are `possible` until reviewed.
- Seller titles can be wrong; that is why `possible` is labelled "בדקו לפני קנייה".
- FIT pages show nothing until migration `20261207120000_fit_engine.sql` is applied to the production database.
