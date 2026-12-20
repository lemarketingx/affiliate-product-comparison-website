# TACHLES FIT: accessories by exact model

Public at `/fit` (replaces the private pilot in `docs/FIT-PILOT.md`). Robot vacuums: Roborock, Dreame, Xiaomi.
Kinds: filters, main brushes, side brushes, mops, dust bags, maintenance kits, spare parts.

## Data flow
1. **Candidates** (`dp_fit_candidates`): AliExpress rows that are published, or rejected only for `brand`/`sales`,
   with >= 100 orders (owner decision 2026-12-06), an affiliate link and an ILS price, matching a brand + accessory
   prefilter; plus published KSP offers with a price (no age cut-off since 20261215100000; their update time is shown).
2. **Classification** (`lib/fit/match.ts`, pure): accessory kind, exact models, origin. Longest model name wins and a
   following variant word/number rejects the match (S7 ≠ S7 MaxV, Q Revo ≠ Qrevo 5AE). Models belong to the brand named
   before them. Devices, liquids, batteries and non-vacuum items are excluded.
3. **Levels**: `verified` = the manufacturer's own SKU / part number appears in the listing, the listing is that kind
   of accessory, and the manufacturer's page names the exact model (evidence registry, below); or an admin approval.
   `possible` = the seller names the model; anything else is not shown. Seller words, orders, ratings, "original",
   similarity to the official part and AI output never verify. A model the manufacturer excludes for that SKU is removed.
4. **Storage**: `dp_fit_matches` (re-synced after the daily discover cron and after each admin decision) puts FIT items
   in the 4-hourly price re-check queue (`dp_due_for_price`). `dp_fit_decisions` holds admin approve/reject/correct.
5. **Pages**: `/fit` (finder), `/fit/{brand}`, `/fit/{brand}/{model}`, `/fit/{brand}/{model}/{kind}`,
   `/fit/accessories/{kind}`. Unknown values are a real 404 and the finder is a real 307 (`lib/fit/route.ts` in `proxy.ts`).
   A model page is indexed only with >= 3 products and its own content: when two models show the same products and the
   same manufacturer parts (e.g. Q5 Pro / Q8 Max), only the first in reference order is indexed; the other stays reachable.
   It carries Breadcrumb, CollectionPage and FAQ JSON-LD.
6. **Purchase**: `/go/{id}?placement=fit&model=…&kind=…` → stored affiliate link only. KSP via `/go/ksp/{id}?placement=fit&model=…&kind=…`; both are counted as `/go/fit/{model}/{kind}` (provider column = store).

Shoppers see only listings with a current price (owner decision 2026-12-06); the admin sees all.

## Verification evidence (TACHLES FIT VERIFY, 2026-12-06)
- `scripts/fit-evidence.mjs` reads the manufacturers' own public store catalogs (`us.roborock.com`, `www.dreametech.com`,
  Shopify `products.json`, ≤ 6 requests, paced) and writes `lib/fit/evidence.ts` with `lib/fit/evidence-build.ts`
  (pure text rules, no AI). Each record: brand, kinds, exact models, excluded models, SKUs, page URL, quoted
  compatibility text, source, check date. "… Series", "all …" and unlisted variants (such as Qrevo S5V) are dropped;
  the title's "for …" list and the body's compatibility line must agree. Older hand-checked Xiaomi pages
  (`lib/preflight/accessory-fit.ts`) are merged in `lib/fit/reference.ts` (`MANUFACTURER_RELATIONS`).
- Refresh: run the script, review the diff, commit. No runtime provider calls; pages and sync read the code.
- Each stored match keeps `evidence`, `source_url` and `checked_at` (`dp_fit_matches`, migration
  `20261207140000_fit_match_evidence.sql`). Model pages list the manufacturer's parts ("מה היצרן אומר").
- Not reachable from the build container: `mi.com`, `roborock.com` (global), `dreame.tech`, `support.roborock.com`.

## Measurement (`dp_fit_events`, `dp_click_events`)
Anonymous daily counts: page views, model searches, zero-result searches, "my model is missing" text (letters/digits,
<= 40 chars), clicks by model and kind (`/go/fit/{model}/{kind}`). Revenue is shown only from verified commission reports;
there is none per model today.

## Sync safety (`dp_fit_sync`)
One transaction. Refused without any change: no array or an empty one (`FIT_SYNC_EMPTY`), a row with a bad id, model,
kind or level/method pair (seller_title can only be "possible"), or a product that is not in `dp_products` (`FIT_SYNC_INVALID`),
and fewer than half of >= 50 stored matches (`FIT_SYNC_SHRINK`) unless an admin runs "sync now". Decisions are a separate
table and are never changed by a sync; the matcher re-applies them every time. Rollback: `supabase/rollbacks/`.

## Admin (`/admin/fit`)
Status counts, sync now, search/click stats, review queue (possible matches), accessories without a model (with
unresolved mentions), manual decisions (clear), brand/model/kind coverage. Brands, models and kinds are code
(`lib/fit/reference.ts`, one line each, covered by tests), not database rows.

## Adding a brand, model or kind
Add it to `lib/fit/reference.ts` (aliases, model names, kind regex), add a test title in `tests/fit-match.test.mjs`,
run `npm test`. New candidate rows need search terms in `lib/dealpilot/categories.ts`.

## Limits
- Real titles rarely carry manufacturer part numbers (0 of 465 candidates on 2026-12-06), so matches stay `possible`
  until a listing carries an official SKU or an admin approves it.
- Seller titles can be wrong; that is why `possible` is labelled "בדקו לפני קנייה".
- FIT pages show nothing until migration `20261207120000_fit_engine.sql` is applied to the production database.
