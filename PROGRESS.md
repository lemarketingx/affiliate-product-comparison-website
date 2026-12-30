# PROGRESS — decisions, changes, tests, blockers

## 2026-11-16 · Milestone 1: persistent catalog, import pipeline, prices
Branch `claude/sharp-meitner-w6pgaa` (from `main` @ 2ef9ffb).

### Inspection findings
- Baseline on `main`: typecheck OK, 81/81 unit tests pass.
- Open PRs not touched: #3 (design/dealpilot-preflight), #16 (brands-originals), #19 (price-transparency copy plus a per-page-view `productdetail.get` call). #19 is based on a diverged branch (it uses `originalPrice`/`pickOriginalPrice`, which `main` lacks) and its Vercel status failed ("Deployment rate limited", Hobby limit of 100 deploys/day). This milestone implements the price check independently. It runs as a scheduled, budgeted batch job rather than on every view, because the 14-Nov probe recorded `ApiCallLimit` on product detail. #19's `ship_to_country` for detail is replaced by `country=IL`, the parameter that succeeded live.
- Vercel project for this repo: `affiliate-product-comparison-website` (`prj_6SSPYDSBhR6Ng4Tr8vzi7YtNdUJV`, team lemarketingxs-projects, Hobby). The Vercel connector in this session gets **403** on its deployments and env vars, so env names and deployment status cannot be inspected from here. The only listable Vercel project, `mortgai`, belongs to another repo and a live site; it was deliberately left untouched.
- Supabase org `lemarketingx's Org` (free plan) holds only the mortgage projects `mortgai` (active) and `kesher-mortgage-partners` (inactive). No dedicated DealPilot database existed, and `supabase/project.json` points at the mortgage project. Neither was touched.
- No AliExpress credentials exist in this environment. The API signs request parameters with the app secret, so a proxy-injected header cannot stand in for them, and no live provider call was possible.
- Existing live evidence: `docs/aliexpress-quality-probe-2026-11-14.json`.
  - Search rows return `sale_price`, `target_sale_price`, `app_sale_price`, `target_app_sale_price`, `original_price`, `target_original_price`, `discount`, `sku_id` and `tax_rate`.
  - Product detail with `country=IL` succeeded.
  - The review endpoint returned `InsufficientPermission`.

### Price-gap analysis
This is what the code shows. It has not yet been confirmed against live AliExpress pages.

| Cause | Evidence | Handling now |
|---|---|---|
| Shown price came from a keyword-search row cached ≥ 6 h, shown with no age | `catalog.ts` cache, `revalidate: 21600` | Every observation is stored with its time. A price older than 48 h is withheld. Detail checks run daily by product ID. |
| Several prices per row: web `target_sale_price` vs app `target_app_sale_price` (often lower), plus original/discount | probe field list | All raw fields are stored per snapshot. The dashboard flags "app price differs" and "provider discount". |
| The price belongs to one `sku_id`, while the affiliate link opens the product on whichever variant AliExpress selects | `sku_id` in rows | The SKU is stored and shown. Search and detail SKUs are compared, and a change is flagged. |
| ILS is AliExpress's own conversion | `target_*` vs `sale_price` USD | The implied rate is compared with the Bank of Israel rate; deviation over 5% is flagged. |
| Personal coupons, new-user prices and shipping are not in the affiliate API | API scope | Stated on the product page. Never invented. |

### Built
- `supabase/migrations/20261116000000_dealpilot_catalog_store.sql`: products, price snapshots, runs, events, term cursors and clicks. RLS is on, and only the service role may execute the `dp_*` functions.
- `lib/aliexpress/normalize.ts`: the pure normaliser, now also used for productdetail.get. It records the raw price fields and which field was used.
- `lib/catalog-store/pipeline.ts`:
  - discovery has budgets, a deadline, a page-size fallback, a quota stop, a resumable cursor, logging, and failed or crashed runs recorded as failed;
  - price refresh works in batches of 20 and automatically unpublishes after 3 consecutive misses.
- `lib/catalog-store/price-view.ts`: the display policy and gap diagnostics.
- `lib/catalog-store/server.ts`:
  - Supabase RPC adapter;
  - a 5-minute cached catalog read, invalidated after every job;
  - the job runner, click logging and dashboard.
- `getCatalog()` prefers the database and falls back to the live cache. The product page shows the price source and age.
- `GET /api/cron/catalog`: a daily Vercel Cron at 02:17 UTC, protected by a `CRON_SECRET` bearer and failing closed.
- `/admin/catalog` with `POST /api/admin/catalog`: run now, unpublish, republish, plus the full dashboard.
- `/go/[id]` clicks are persisted with product, source and time only.
- `.github/workflows/ci.yml` runs typecheck, tests and build.
- Docs: `PRODUCT-VISION.md`, `CLAUDE.md`, `SPEC.md`, `TASKS.md`, this file.

### Tests run
- `tests/catalog-store.test.mjs` contains 12 tests. They run the real migration in pglite (PostgreSQL in WASM) and use raw-shaped TEST FIXTURE payloads. They cover:
  - dedupe across runs and terms;
  - new-versus-updated counting;
  - cursor advance, exhaustion and reset;
  - failure, quota and crash handling;
  - page-size fallback;
  - price history and gap rows;
  - automatic unpublishing;
  - manual unpublish persistence;
  - role isolation;
  - constraints and the stale-price policy.
- Mutation check: breaking the "already published" logic in `dp_ingest` makes test 2 fail, so the test is not vacuous.
- Full unit suite: 93/93. `npm run typecheck` passes and `npm run build` passes.
- Playwright (preinstalled Chromium): new `tests/e2e/catalog-store.spec.ts`, 3/3 PASS.
  - The cron endpoint returns 401 with no `CRON_SECRET` and with a forged bearer.
  - The admin API returns 401 for anonymous callers.
  - `/admin/catalog` renders at 320, 375 and 1440 with no horizontal scroll and an honest "not configured" state.
- New `tests/e2e/catalog-store-flow.spec.ts` (7/7 PASS) runs on an isolated server on port 3105. It uses the fixture AliExpress provider and a fixture Supabase endpoint (`tests/fixtures/store.mjs`), which is pglite running the **real migration**. That executes the unmodified `server.ts` RPC contract, the cron job, the database-backed storefront and the admin page. It verifies:
  - a seeded product whose price is 5 days old is listed with **no** price;
  - cron with a wrong secret returns 401;
  - cron with the right secret imports: 30 calls, 1,355 inserted, 871 published, duplicates across terms collapsed, and 199 prices re-checked by product ID;
  - a second run shows inserted + updated = unique, so nothing is inserted twice;
  - the storefront reads from the database and shows the detail price with its source, time and SKU;
  - `/go` returns a 307 immediately and the click is stored;
  - the admin dashboard shows totals, the 4% search-vs-detail gaps with explanations, runs, warnings and 1 click, with no horizontal overflow at 320, 768 and 1440 (screenshots under `test-results/`, not committed);
  - after an admin unpublish, `/go` returns 404.
- Observed during that run: a second import inside the same hour stops early on the in-process provider-call guard (`PROVIDER_QUOTA_GUARD`, limit = budget + 10 per hour). The run is marked partial and the cause is logged. This is deliberate protection of the AliExpress quota. A manual "run now" shortly after the cron run will therefore do little, and the dashboard says why.
- **Pre-existing e2e failures.** On this branch the full e2e run gives 21 passed and 15 failed. On untouched `main` @ 2ef9ffb, the same command gives 11 passed and the **identical set of 15 failures** (diffed), so this work causes no regression. Cause not investigated. They are queued in TASKS.md and were not modified.
- Everything above is fixture evidence. It proves the code paths, not the live AliExpress or Supabase integration.

### Owner actions needed (minimum)
1. **Database.** Approve a dedicated Supabase project for DealPilot. It would be the third project in the free org, which allows 2 active free projects. Alternatively, choose to delete or keep paused the inactive `kesher-mortgage-partners`; this needs your decision.
2. **In Vercel → affiliate-product-comparison-website → Settings → Environment Variables (Preview first):**
   - `DEALPILOT_SUPABASE_URL` and `DEALPILOT_SUPABASE_SERVICE_ROLE_KEY` from the new project (Project Settings → API). Server-only; never `NEXT_PUBLIC_`.
   - `CRON_SECRET`: a random value of 32 or more characters.
   - Keep the existing `ALIEXPRESS_APP_KEY`, `ALIEXPRESS_APP_SECRET` and `ALIEXPRESS_TRACKING_ID`.
3. Apply `supabase/migrations/20261116000000_dealpilot_catalog_store.sql` to the new project. Paste it into the SQL editor, or tell Claude the project exists and it will apply the migration and run the Supabase security advisors.
4. Redeploy. Then open `/admin/catalog` and press "הפעלת ייבוא ובדיקת מחירים עכשיו".
   - Vercel Cron fires **only on the production deployment**. The daily job therefore will not run until this branch is merged to `main` and the variables are also set for **Production**.
   - The older setup note put the AliExpress keys in Preview only. Until that changes, the cron is configured but not running.
5. Optional: in GitHub branch protection for `main`, mark the CI check as required.

### Not done / blocked
- **BLOCKED:**
  - a real import against AliExpress;
  - a rerun without duplicates on the real DB;
  - a price comparison against 20 real AliExpress pages;
  - cron execution after deploy.

  All of these wait on the env and database above.
- **NOT TESTED:**
  - The CI workflow has never run. It triggers on pull requests and on pushes to `main`, and no PR was opened.
  - The Vercel deployment state of this branch: the Vercel connector returns 403 for this project.
  - The admin page with real, non-fixture data.
  - Conversion and commission import, which waits on orders-API permission.
- The live site behaves exactly as before until the owner actions above are done, because without the database variables the code takes the old path.
- Creating the Supabase project from this session was denied by the permission system and was not retried.

## 2026-11-16 (afternoon) · Price refresh fails with `PROVIDER_RESULT_402_INVALID_PARAMETER`

### State found (real DB `dealpilot`, `kjkkuhqebtyfohhvwnfs`)
- Owner commits on the branch since the morning session:
  - `63f0b22`: buy button goes through `/go`.
  - `a3b226a`: a configured store is authoritative; no fallback to the old cache.
  - `98bdf8f`: detail call uses `target_currency=USD` instead of ILS.
- Runs:
  - #1 discover: 32 calls, 46 published.
  - #2 price refresh at 12:30 (Israel time): 3/3 calls failed with 402.
  - #3 discover: 15 updated.
  - #4 price refresh at 12:40: 3/3 calls failed with 402.
- The USD deployment (`98bdf8f`) completed at 12:36, so run #4 most likely ran with USD and still failed. The currency was therefore probably not the only rejected parameter. This cannot be proven from here: the Vercel connector returns 403 for this project, so which deployment served run #4 is not visible.
- The provider message was discarded, so the rejected parameter was unknown.
- Products: 1,715 total, 46 published.
  - All prices come from the search (ILS). No product has a detail-checked price.
  - All 46 published search snapshots have a SKU, and 28 also keep the USD `salePrice`.

### Diagnosis
- The live probe on 2026-11-14 succeeded with `product_ids` (one id) and `country=IL` **only**.
- The failing calls added `target_currency`, `target_language=HE` and `tracking_id`, plus 20 comma-separated ids.
- Any of those could be the rejected parameter. AliExpress's 402 text names it, but the code threw the text away.

### Fix (`67c1cb4`)
1. `AffiliateError.detail` keeps the sanitised provider message (`safeProviderMessage`, with the app key, secret and tracking id redacted). It is written to `dp_import_events` only, never shown to visitors.
2. `lib/aliexpress/detail-profiles.ts` defines five parameter profiles: `full` → `no_language` → `no_currency` → `country_only` → `probe_single`. The last one is exactly the request that succeeded on 14-Nov.
   - On `INVALID_PARAMETER` the job steps down one profile.
   - The accepted profile is reused for the rest of the run and logged as `DETAIL_PROFILE_ACCEPTED`.
   - Every attempt counts against the call budget.
   - Ids that a smaller batch cannot include go back to the queue; they are not counted as missing.
3. Migration `20261116130000_detail_price_currency.sql` was **applied to the real DB**. It is additive: one constraint widened, two functions replaced.
   - A USD detail quote never overwrites an ILS price as ILS.
   - If the USD price is unchanged since the search quote (same SKU), the ILS quote is *confirmed* as current (`price_method='confirmed'`).
   - If the USD price changed, the fresh USD price is shown, labelled USD.
   - The gap view compares only in one currency.
4. The product page and the admin table label confirmed and non-comparable prices.

### Tests
- Unit: 100/100, including 4 new tests. They cover:
  - 402 → sanitised message;
  - profile step-down, reuse, budget, and deferral of single-id batches;
  - logging of the provider message and accepted profile;
  - USD confirm / replace / SKU mismatch / never relabelling the currency.
- Real DB, inside a transaction that was rolled back (verified: 0 detail snapshots afterwards), on a real published product:
  - its own USD price → `confirmed`, still 102.90 ILS;
  - USD +10% → 34.39 **USD**, method `detail`.
- Supabase security advisors: only INFO `rls_enabled_no_policy`, which is intended (service role only).
- e2e on the fixture Supabase: catalog-store flow 7/7 and catalog-store 3/3. The fixture now answers ILS with a 402, as seen live.
- Typecheck and build pass.
- Vercel Preview for `67c1cb4` reports "Deployment has completed" (GitHub status). CI `verify` was in progress when this was written.

### Still BLOCKED: live verification
- No AliExpress credentials exist in this session, and the admin button needs GitHub OAuth. A live price refresh therefore cannot be triggered from here.
- **Owner action:** on the PR #20 Preview open `/admin/catalog` and press "הפעלת ייבוא ובדיקת מחירים עכשיו" once. The events table will then show either `DETAIL_PROFILE_ACCEPTED · <profile>` or the provider's own 402 text. Claude can read the result from the database.

## 2026-11-16 (evening) · Frequency limit, separate jobs, one job at a time

### Real evidence (DB `dealpilot`, runs #5–#6, owner-triggered)
- **Run #5 (discover):** 0 calls. Every term is exhausted until its 7-day reset, so no search calls were spent.
- **Run #6 (price refresh), status `partial`:**
  - 5 calls, 20 products checked: 15 updated, 5 confirmed.
  - Profiles `full`, `no_language` and `no_currency` → 402; `country_only` was accepted.
  - The next call got `PROVIDER_ERROR_ApiCallLimit` with the provider message "Api access frequency exceeds the limit. this ban will last 1 seconds". This is a per-second frequency limit, not the daily quota.
- **Deduction:** `no_currency` (country + `tracking_id`) failed while `country_only` succeeded, so **`tracking_id` is the rejected parameter**. Every earlier ILS attempt also carried `tracking_id`, so ILS without it was never tried.
- **Side effect:** `country_only` answers in USD. 15 of the 46 published products currently show USD prices; the currency is never relabelled.
  - 9 of the 15 had no USD `salePrice` in their search snapshot, so no confirmation was possible.
  - 6 had a USD price that changed (average 3.06%).
  - All 5 confirmed products kept ILS, with a 0.12% average USD gap.

### Built
| Commit | What it does |
|---|---|
| `5c0202e` · goal 1 (rate) | `lib/aliexpress/pacer.ts`: all gateway calls in a process are spaced ≥ 1.1 s (`DEALPILOT_ALIEXPRESS_MIN_INTERVAL_MS`). A short ban (≤ 10 s, parsed from the provider's own message) is waited out once and counted in the budget. A long or unparseable ban stops the run (no guessing). Applied in discovery and in the detail profiles. |
| `5c0202e` · goal 2 (separate jobs) | `/api/cron/catalog?job=discover\|prices`, two daily Vercel crons (02:17 and 03:47 UTC) and two admin buttons. A price check spends no search calls, and an import spends no price calls. |
| `5c0202e` · goal 3 (one at a time) | Migration `20261116150000_run_lock.sql`: `dp_start_run` takes `pg_advisory_xact_lock` and refuses while another job runs (SQLSTATE DP409 → `RUN_IN_PROGRESS` → HTTP 409, with no provider call). A run stuck for more than 10 minutes is closed as abandoned. |
| `69b86be` | New first profiles `ils_no_tracking` and `usd_no_tracking`. Rejected profiles are logged (`DETAIL_PROFILE_REJECTED`) and skipped for 30 days (migration `20261116160000`), so each costs at most one call. |

### Tests
- **Unit: 109/109.** New tests cover:
  - ban parsing on the verbatim live message;
  - pacer spacing and queueing;
  - retry counted in the budget, and stopping when banned again;
  - the run #6 replay: the price refresh continues past the ban and succeeds;
  - discovery riding through a ban;
  - the database lock, sequential (refusal, then release, then abandonment);
  - profile memory;
  - the live scenario where only `tracking_id` is rejected → the ILS profile is accepted on the first call and prices stay ILS.
- **Static check only:** the lock-before-check statement order. pglite cannot run a true two-session race.
- **e2e (fixture Supabase): 11/11**, including separate jobs (a prices job leaves `discovery = null` and vice versa), with real pacing at 200 ms in the test server.
- **Real DB:**
  - Migrations `run_lock` and `detail_profile_rejections` applied, both additive.
  - Inside a rolled-back transaction: the remembered profile is `country_only`, a first start returns id 7, a second start is refused with `RUN_IN_PROGRESS / DP409`.
  - After commit: `dp_last_detail_profile` = `{profile: country_only, rejected: []}`, and no run is left running.
- Typecheck and build pass.

### Not verified (BLOCKED / NOT TESTED)
- **BLOCKED:** whether AliExpress accepts `ils_no_tracking` (unverified until the next real run). If it does, the 15 USD prices return to ILS at the next price check.
- **BLOCKED:** a real price run with pacing; it needs the owner's button or a cron.
- **NOT TESTED:**
  - a true two-session race against the real DB;
  - the crons themselves, which fire only on Production after a merge;
  - the effect of the missing `tracking_id` on detail answers. Affiliate links come from the search's `promotion_link`, not from the detail call, so links should not be affected, but this is unverified.

### Live result, run #8 (owner pressed "בדיקת מחירים עכשיו", 14:53 Israel time)
- **PASS (live):** `ils_no_tracking` was accepted on the **first** call. This confirms that `tracking_id` was the rejected parameter.
- Status `succeeded`: 2 calls (20 + 6 products), 26 updated, 0 failed, no ban, 4.8 s.
  - Pacing worked: there was no `ApiCallLimit`.
  - No search calls were made, because the jobs are now separate.
- **Price accuracy, search vs product-ID check (same currency):** 26/26 identical. Average and maximum gap are 0.00%, the SKU is the same in all 26, and the field used is `target_sale_price`.
  - So the feed data is consistent. Any remaining difference against the AliExpress page is checkout-side: app price, coupons, the variant the shopper picks, or shipping. It is not stale data.
- Published products now:
  - 31 in ILS: 26 by product-ID check, 5 confirmed;
  - 15 in USD, from run #6 (`country_only`).

  All 46 are fresh (under 48 h).
- The 15 USD products were not due (minimum 20 h between checks). Their `price_check_at` was reset (a scheduling field only; prices unchanged), so the next price check re-queries them with `ils_no_tracking`. A shekel answer then replaces the USD price.

## 2026-11-16 (evening, 2) · Run #9 and affiliate link verification
- **Run #9 (owner, 14:55, prices):** `ils_no_tracking`, 1 call, 15 updated, no errors. **All 46 published products are now priced in ILS** and fresh.
- **Stored affiliate links:** all 46 are long-form `https://s.click.aliexpress.com/s/…` promotion links. The stored product URLs carry `pdp_npi` (original price, sale price, SKU) and `affd`.
- This sandbox cannot reach AliExpress (proxy refuses `s.click.aliexpress.com` with 403), so the links cannot be verified from here. The check therefore runs server-side on Vercel, as a job.
- **Built (`8d7bfbc`):**
  - `lib/aliexpress/link-check.ts` follows the redirects of a promotion link without loading the product page. It records:
    - whether every hop stays on AliExpress;
    - whether the chain reaches the **same product id**;
    - which affiliate parameter *names* survive (`aff_fcid`, `aff_platform`, `sk`, …; values are never stored).
  - 200 pages that redirect by script or meta refresh are handled, preferring a link to the expected product. A mismatch seen only in a page body is inconclusive and never unpublishes.
  - Job `links`: third daily cron (04:23 UTC) and an admin button, 8 links per run, oldest first, re-checked every 7 days. It shares the one-job lock.
  - Migration `20261116170000_link_checks.sql`, **applied to the real DB**: link status columns and the `link_check` run kind. `wrong_product` and `not_aliexpress` unpublish automatically (logged); `broken` is only recorded.
  - The admin panel "קישורי שותפים" shows checked, ok, with affiliate params, unverified, and unpublished-by-link.
- **Tests:**
  - unit 112/112 (classification, page redirects, inconclusive handling, DB recording and unpublishing, lock);
  - e2e 12/12 (`job=links` through the real server with fixture redirects: 8 checked, ≥ 7 ok, with affiliate params);
  - build OK.
  - Real DB after the migration: `dp_link_summary` = 46 published, 0 checked; 8 due.
- **BLOCKED: the first live link check.** It needs the owner's button, "בדיקת קישורי שותפים עכשיו". Note that following a promotion link may count as a click in the AliExpress portal; only 8 links per run are checked.

### Live result, run #10 (owner, 15:08, link check)
- **PASS (live):** 8/8 links OK, status `succeeded`, 6.7 s, no errors, 0 unpublished.
  - Each link reached its product in **1 redirect** (`s.click.aliexpress.com` → `www.aliexpress.com/item/<id>.html`).
  - The product id **matched in all 8**.
  - All 8 carried the affiliate parameters `aff_fcid`, `aff_fsk`, `aff_platform`, `aff_trace_key`, `sk`, `terminal_id`, `afSmartRedirect` and `pdp_npi`.
- **Not provable from the links:** that the tracking id inside them is the owner's own. The parameter values are opaque. That needs the AliExpress portal's click report.
- **Simple owner check:** today's clicks in the portal should include these 8 link checks plus the `/go` click recorded earlier.

## 2026-11-16 · Pre-merge gates (owner chose "finish gates, then merge")
### Gate 1: security review of the SQL service-role functions (PASS, real DB)
- **Functions:** all 19 `dp_*` functions run as SECURITY INVOKER with a fixed `search_path=public`. anon and authenticated have no EXECUTE; service_role has.
- **Tables:** all 6 `dp_*` tables have RLS on and no anon or authenticated privileges.
- **Supabase advisors:** only INFO `rls_enabled_no_policy`, which is intended.
- **Code:**
  - No secret is referenced with `NEXT_PUBLIC_`.
  - The service key and secrets are read only in server-only modules, and no client component imports them.
  - No DB or provider error text reaches responses; only short codes do.
  - `rpc()` accepts only `dp_[a-z_]+` names.
  - The link checker fetches only `https` AliExpress hosts, checked before every hop, and reads at most 64 KB of a 200 body.
  - Cron uses a timing-safe Bearer check and fails closed.
  - Admin APIs require an admin session, same-origin and a rate limit.

### Gate 2: e2e triage (35 → 36 of 38 pass)
- **Before:** the 15 failures were identical on `main`. Cause: the brand-first redesign (`fdcf574`, `a425f8f`, `86f72ca`, `63f0b22`) changed the markup, copy and features without updating the e2e tests.
- **Real defect fixed:** the homepage had **no `<h1>`**. A visually hidden h1 was added, so the design is unchanged.
- **Stale tests updated, with the same strictness:**
  - hero class, navigation, category and search labels;
  - product copy, still checked as "not verified";
  - the buy CTA now goes through `/go`;
  - a strict-mode bug in premium-home (every card is now checked);
  - a wait for the cold catalog build (async by design);
  - the autopilot test starts at `/autopilot`.
- **Still failing, owner decision (not skipped or disabled):**
  - `preflight.spec:123`, "מה כנראה לא בקופסה": the feature was removed from the product page in `86f72ca`. Restore it, or approve deleting the test.
  - `populated-flow.spec`: the fixture and assertions predate the brand-first catalog (an unbranded product, an "אופנה ואביזרים" category). Needs a rewrite.
- **Result:** unit 112/112, e2e 36/38, typecheck and build pass.

### Gate 3: CI and Production
- CI (`verify`: typecheck, unit, build) runs on every push to PR #20.
- Production env vars (DB, `CRON_SECRET`, AliExpress) cannot be read from here (Vercel 403). Without them, Production keeps the legacy live-cache catalog and the crons answer 503 `STORE_NOT_CONFIGURED`, so the merge is safe either way.

## 2026-11-16 · Milestone 2 started: brand and one storefront
- The branch was restarted from `main` (`bae2e6f`) after PR #20 merged.
- **Baseline:**
  - Screenshots of the incumbent (`docs/screenshots/design-lab/before-*`) show the home page navy/gold and the product page boarding-pass cream, two different languages.
  - The header search button is an empty circle.
  - Speed baseline recorded in `SPEC.md`.
- **Name:** `docs/BRAND-NAMING.md`, with domains checked live (Vercel registry) and conflicts searched.
  - DealPilot: all main domains are taken, and a same-category "DealPilot" coupon app exists (LoudCrowd).
  - "שקוף": rejected, because Shakuf is an Israeli news nonprofit.
  - **Recommended: תכל'ס (Tachles).** `tachles.shop`, `.deals` and `.io` are free. `.co.il` and the trademark register are NOT CHECKED.
  - Nothing renamed on the site; awaiting owner approval.
- **Symbol:** a tag with a "bottom line" bar and a check, not a cart. It replaces `public/favicon.svg` (name-neutral). Lockups for the proposed name, light and dark, are in `public/brand/`.
- **Design lab:** `/admin/design-lab` renders three directions on the same slice with real catalog rows; no horizontal overflow at 390 and 1440. Scored in `docs/DESIGN-DIRECTIONS.md`: **A "השורה התחתונה" chosen (18/20).**
- **Inputs:** PRs #3 and #16 were read as inputs, not merged. Both target an old base branch.
- **Next:** token layer, then migrate in revenue order (product card → product page → home → listings → states), with e2e updated in the same commits.

### Milestone 2, increment 1: product card and product page in direction A
- **Built:**
  - `app/bottomline.css`: the token layer (`--bl-*`), plus card and product-page styles.
  - The card (`app/product-card.tsx`) loses the boarding-pass elements (flight code, barcode, perforation). It shows the brand, a 2-line title, reported sales, the price as a receipt line in tabular mono, "המחיר נבדק לפני N שעות" (`freshnessLabel`, unit-tested), the tax badge and an honest verification chip. The whole card is one link.
  - Product page: one visible h1, and a receipt block covering the price with its source and check time, import tax, shipping ("מוצג בקופה") and "השורה התחתונה", which links to the existing true-cost calculator.
  - The CTA goes through `/go`. A mobile sticky buy bar was added. The "חלופות מאותה קטגוריה" section replaces the airport copy.
  - `lib/brand.ts` centralises the brand name. It is still DealPilot, pending approval.
- **Bugs found and fixed during QA:**
  - **The CTA text was invisible.** The legacy `.fp a { color: inherit }` beat `.bl-cta`; links now use `a.bl-cta` specificity.
  - **Narrow cards clipped the title and price** at 390 px (two columns). Fixed with a `minmax(0, 1fr)` track and a container query that stacks the price.
  - **A QA pitfall, recorded so it isn't repeated:** a stale `next-server` process kept serving HTML from an old build, which made the page look unstyled. Kill `next-server` too, not only `next start`.
- **Checks:**
  - No horizontal overflow and exactly one h1 at 320, 375, 390, 768, 1024, 1440 and 1920 on `/deals` and the product page.
  - The CTA text computes to white.
  - No card child sits outside its card at 320, 390 or 1440.
  - Unit 113/113. e2e 36/38: the 2 owner-decision tests remain failing; selectors moved to roles and labels.
- **Not done yet:**
  - The header and footer shell still use the old cream/airport language ("מגדל פיקוח", "שעון ישראל").
  - Home, listings, category/brand pages and the loading/error/404 states are not migrated.
  - The OG image is missing.

## 2026-11-16 · Phase 2 continued: owner decisions, full storefront in direction A
### Owner decisions applied
1. **תכל'ס is not approved:** the active Israeli site "תאכלס" (tachlis.co.il) creates a confusion risk. Name research round 2 is in `docs/BRAND-NAMING.md`: five names scored, with a live domain check; Israeli trademarks are **NOT CHECKED** (the ILPO host is unreachable from here and gov.il returns 403). Recommendation: **מחיר אמת**, backup **סופית**. The live name stays DealPilot; it lives only in `lib/brand.ts`.
2. **"מה כנראה לא בקופסה"** stays removed until verified product data exists. The browser test that asserted it was replaced; a comment in `tests/e2e/preflight.spec.ts` records the decision, and the test now asserts that the heading is absent.
3. **populated-flow rewritten** for branded products: card, brand link, ₪ price only, header search, product receipt, CTA `rel=sponsored`, `/go` ignores `?url=`, brand page, and a 375 px buy bar.

### Built
- Shell: symbol, swappable wordmark, disclosure top line, search with a visible "חיפוש" button (it used to be an empty circle), nav and mobile menu, footer. All airport copy removed.
- Home: h1 with the promise, real catalog facts (count of prices checked within 48 h, DB only), the official-campaign carousel restyled, brand logos, category banners, how-it-works, and best sellers.
- Catalog, search, category and brand lists; category tiles; loading skeleton (respects reduced motion); error page; 404 with search.
- `freshnessLabel()` in `price-view.ts` (unit-tested).

### Tests (local, fixtures)
- typecheck OK · unit **113/113** · build OK · e2e **38/38**.
- QA: 8 pages × 7 widths (320–1920): no horizontal scroll, exactly one h1, no broken images, minimum price font 19 px.
- axe-core 4.10.3 WCAG 2.1 A/AA: **0 violations** on 8 pages at 390 and 1440. Fixed along the way:
  - invisible "סינון" button text (legacy `!important`)
  - pager contrast
  - five brand-logo colours below 4.5:1
- Speed: see `SPEC.md` (no regression; mobile deals improved from 724 to 432 ms).
- Screenshots: `docs/screenshots/phase2/`.

### Findings
- Test flake root cause: during streaming, Next keeps content in a hidden wrapper for about 30 ms, so role queries could see 0 links. Tests now wait for the first card to be visible.
- The legacy no-DB `/go` path waits up to 15 s and answers 503 while a cold catalog builds. Production reads the database, so it is unaffected; this is logged in TASKS.
- On mobile, the catalog's policy notice and tax note push the first products below the fold; logged in TASKS.

### Not done / blocked
- Production unchanged; nothing merged to `main`.
- `/admin/design-lab` must be removed before any merge.
- The OG image waits for the approved name.
- Product images from the AliExpress CDN are blocked in this sandbox, so image rendering was tested with fixture images. Live images: NOT TESTED here.

## 2026-11-17 · Launch readiness round (owner: no merge, no Production change)
Full report: `docs/LAUNCH-READINESS.md`. Name research: `docs/BRAND-NAMING.md` (round 3).

### Decisions and corrections
- **מחיר אמת withdrawn.** A same-category "מחיר אמת" deals site exists; round 2's search method missed it. Round 3 searches each name with category words, in Hebrew and transliteration.
- **Round 2 `.co.il` results were wrong.** The Vercel registry tool answers "taken" even for a random `.co.il`. Every `.co.il` is now NOT CHECKED.
- **Price job run #12 made 0 calls, and that was correct.** Prices were 16 h old and the minimum age is 20 h. An earlier "due" count of mine used the wrong condition.
- **Discovery found 0 new products** because all 24 terms are exhausted (sales-sorted results, threshold 5,000). The rule is correct; growth needs new terms (owner decision). Rules were not relaxed.

### Live checks (Production, read-only except one test click)
- Environment network: added `affiliate-product-comparison-websit.vercel.app` and `ae-pic-a1.aliexpress-media.com` (owner-approved prompt).
- Images: 46/46 originals and 46/46 thumbnails HTTP 200.
- Purchase path: 307 to the stored link, visitor `url=` ignored. One test click was recorded (`dp_click_events` id 2, source `other`, 2026-11-17 07:24:40 UTC).

### Code
- Display rules: parts and multi-brand stores no longer count as brand proof; seller sale banners are stripped; "car" needs a car word. Applied at read time and at ingest, with unit tests on real rows.
- Image fallback that also catches failures before hydration. The thumbnail is also used for the `aliexpress-media.com` host.
- Mobile catalog compacted; e2e checks the first screen at 4 sizes.
- `font-display: optional` and a body-font preload (CLS was up to 0.23 on real data, now ≤ 0.042).
- Empty-category state; `/admin/design-lab` removed.

### Tests (final build)
typecheck OK · unit **120/120** · build OK · e2e **43/43** (run right after a real-data local server, which proves the cache fix) · axe 0 violations on real data (5 pages × 2 viewports) · 120/120 card images loaded as thumbnails.

### Follow-up corrections (same day)
- The "intermittent" store e2e failure was cache leakage between local servers: the store cache key lacked `DEALPILOT_CACHE_NAMESPACE`. Reproduced on demand, then fixed.
- Mobile LCP: locally FCP = LCP; the local server is uncompressed HTTP/1.1, Production is HTTP/2 + brotli, so the numbers are not comparable. A Preview measurement is needed (LAUNCH-READINESS D12).
- Names: re-ran the "מחיר אמת"-style query (exact phrase + "השוואת מחירים", extended) on each candidate. "תחתית" is also a product type on Zap and CHP; "שורלי" has a possible insurance-comparison mention. Lead candidate is now **סופית**, with no strong winner.
- Brand rule: sister brands count once; promo words match whole words only.

## 2026-11-17 (afternoon) · Business readiness for a trial launch
Report: `docs/TRIAL-READINESS.md`. Production actions: `docs/CATALOG-ACTIONS.md`. Expansion data: `docs/CATALOG-EXPANSION.md`. Names: `docs/BRAND-NAMING.md` (round 4).

- **Production data (owner-requested):**
  - Product 1005009849771017 unpublished via `dp_set_unpublished` after verifying it is a multi-brand parts listing; event logged.
  - All 46 affiliate links checked with the job's code and recorded as run 14: 46/46 ok, same product ID.
  - An unintended test click (row 3) came from a stale-cache redirect; the cause is documented.
- **Branch:**
  - Empty categories hidden everywhere.
  - Final-price note on the product page.
  - Toocki brand and 12 model-level terms, chosen from provider data (`orders`, `commission_rate`, brand-run stores).
  - Tests updated for the new behaviour: the empty-catalog test now expects no category tabs; the warm-up wait is longer for the no-DB path; the store test scans for a detail-checked product.
- **Tests:** unit 121/121 · e2e 44/44 · typecheck and build OK.
- **Blocked:**
  - Preview performance: no Preview link yet.
  - `.co.il` and trademarks: ISOC and TMview block automated access.

## 2026-11-17 (evening) · Owner report: site price ≠ AliExpress price
**Diagnosis (read-only, live DB and Production):**
- The site shows exactly what the database holds: 18/18 products match.
- After the owner lowered the threshold to 500 (main 78aab2e), 315 of 360 products went live with a price from the previous day's search, about 26 h old, never re-checked.
- Prices moved sharply in 24 h. Among the 45 checked products the average change was 4.9% and the maximum 9.3%. About half changed by about 9%, which looks like a promotion step rather than drift.
- At the same moment, the search price and the product-ID price were identical (46/46 same SKU, 0% difference), so the cause is **age, not source**.
- AliExpress product pages block automated access (bot check), so the AliExpress-side price was **not observed** here. Match: NOT VERIFIED.

**Fix (branch, needs merge):**
- Re-check minimum age 20 h → 2 h. Before, a price checked at 10:32 was skipped by the next day's run.
- Display limit 48 h → 30 h.
- Above 12 h, the card and product page say the price may have changed.
- A 4-hourly GitHub Actions schedule runs the price and link jobs (needs secret `DEALPILOT_CRON_SECRET`).
- Link checks per run 8 → 25 (315 links are unchecked).
- Tests: unit 123/123; e2e 44/44 (link-count and 500-threshold expectations updated).

**Owner actions:**
1. Run the price check now from `/admin/catalog` (it covers all 360).
2. Add the secret.
3. Merge.
4. Send one concrete example (product, both prices, app or web, variant).

## 2026-11-18 · Merge #27 and live speed check (owner approved)
- **Verified live first:**
  - The price-fix work merged by ChatGPT (#23) runs: the 4-hourly workflow succeeds, so the secret is set.
  - The oldest price was 4.4 h old, none older than 12 h.
  - 520 products published after the nightly discovery.
  - Links: 145 ok, 375 waiting, 0 bad.
- **PR #27:** self-hosted logos for 21 brands, 7 data-backed brands, and product-level terms. CI was green and the PR merged cleanly at 09:12 UTC. Production now serves `/brands/*.svg|png`.
- **Performance on the real deployments** (real images; Pixel 7 profile with 4× CPU slowdown, 1.6 Mbps and 150 ms RTT, plus desktop; median of 3 runs per page):

| Page | Mobile LCP: Preview (logos) | Production before | Production after merge | Desktop LCP: Production after |
|---|---|---|---|---|
| Home | 1,844 ms | 1,696 | 1,680 | 792 |
| Deals | 1,776 | 1,592 | 1,560 | 708 |
| Category | 1,824 | 1,536 | 1,752 | 680 |
| Search | 1,736 | 1,560 | 1,664 | 664 |
| Product | 1,472 | 1,504 | 1,496 | 624 |

  - Before and after on Production differ by −120 to +216 ms in both directions, which is measurement noise. The logos did not slow the site.
  - On every page and run: axe WCAG 2.1 AA 0 violations, CLS ≤ 0.033, 0 broken images.
  - Mobile LCP of about 1.5–1.8 s is bound by first paint (FCP = LCP) under the throttled profile. This closes the open "Preview performance" item.

## 2026-11-18 · The bottom line: estimated cost to Israel (owner approved)
- `estimateIsraelTotal()` in `lib/preflight/tax-estimate.ts` (pure, unit-tested) computes the supplier price plus the import VAT on the item, using the verified tax rules (`IMPORT_TAX`) and the Bank of Israel rate.
  - It is always labelled "before shipping": the affiliate API returns no shipping cost.
  - Above the $75 exemption it is a lower bound ("לפחות"), because VAT also applies to shipping and some products carry purchase tax.
  - With no rate, no price or unverified tax rules, it returns no number.
- **Product page:** the "השורה התחתונה" row in the price box shows the number with a short explanation and a link to the calculator to add shipping.
- **Card:** a "לישראל: לפחות ₪X לפני משלוח" line, only when VAT applies. Exempt products already show "פטור ממסים".
- **Tests:** unit 131/131; e2e 45/45, including a new test for the card line and the receipt row.

## 2026-11-18 · Motion: seller videos, moving strip, Ken Burns, scroll reveal (owner: "כן להכל")
**Product page: seller videos**
- Source: the provider field `product_video_url`, which the 2026-11-14 probe lists in both product.query and productdetail.get. No real value has been observed yet.
- `normalize.ts` accepts https only, on AliExpress video hosts: `*.alicdn.com`, `*.aliexpress-media.com`, `video.aliexpress.com`, `cloud.video.taobao.com`. For a rejected URL, only its hostname is kept, for diagnostics.
- Migration `20261118000000_product_video.sql` (additive): `dp_products.video_url`; `dp_set_videos` (service role only, https only, never clears a stored video); `dp_catalog` returns the column. `dp_ingest` and `dp_record_prices` are **not** replaced.
  - **Applied to the live project** `kjkkuhqebtyfohhvwnfs` on 2026-11-18, before the merge. Before applying, the live `dp_catalog` matched the repository text.
  - After applying: 520 published rows, `video_url` key present, `anon` cannot call either function.
- Discovery and the 4-hourly price check both store videos. Job stats gain `videos: {seen, accepted, stored, writeFailed, rejectedHosts}`. **The first live run shows whether the host allowlist is right.**
  - A failed video write never fails a job (tested).
- Gallery: the `<video>` element is mounted only after a click, so there is no request on page load (e2e). It is labelled "סרטון של המוכר, מתוך AliExpress". On error the gallery drops it and shows the image.

**Home page**
- Moving strip: logos of brands with listed products, plus the 12 best sellers labelled "מכירות מדווחות לפי הספק".
  - Pause button, plus a pause on hover or focus (WCAG 2.2.2).
  - The loop copy and the repeated filler items are `aria-hidden`/`inert` and not focusable.
  - Reduced motion: no motion, and the strip scrolls.
  - Checked: no gap at 0–99% of the loop at 390 and 1920 px.
- Ken Burns: a finite slow zoom on the carousel images, per slide.
- Scroll reveal: transform only, below the fold, inside `@supports (animation-timeline: view())`.

**Tests:** unit 136/136 · e2e 48/48 · typecheck and build OK.
- Local real-data server, 10 page × mode runs: axe 0, CLS ≤ 0.04, no overflow, 0 broken images. The home LCP element is still the H1.

**NOT VERIFIED**
- A real seller video: no real `product_video_url` value has been seen. This will be known after the first price run on the merged code (stats `videos`).
- Axe with the video player open was not run on real data (no real video).

**Speed: Production (before) vs branch Preview (after)**, live, same script, 2 runs:

| Page | Production LCP | Preview LCP | Production CLS | Preview CLS | axe |
|---|---|---|---|---|---|
| Home, mobile | 3.14 s | 1.23–1.35 s | 0.026 | 0.027 | 0 |
| Home, desktop | 0.81 s | 0.68–0.93 s | 0.033 | 0.011–0.036 | 0 |
| Product, mobile | 1.52 s | 1.61–1.72 s | 0 | 0 | 0 |

- No measurable cost; the differences are within run-to-run noise.
- **Caught and fixed on Preview:** the first Preview build had home CLS 0.121. Brand logos loading after first paint widened the moving row. Fixed with a fixed pill width (commit 90022fe).
- The remaining home shift is the hero reflow that Production already has.

## 2026-11-23 · Owner answers and the open list
Owner: keep the name DealPilot; find more terms; env vars are set; test clicks are my decision; the portal check is theirs.

- **Name:** DealPilot stays. The OG image is `public/og.png` (1200×630), wired into `openGraph` and `twitter`.
- **Env vars:** verified from the live DB, not from Vercel. Discovery runs daily, prices and links every ~4 h, and every run since 21 Nov succeeded. 873 products are published, and 138 have a seller video (the video host allowlist works: 0 rejected hosts).
- **Search terms:** all 57 were exhausted. 32 terms and 2 brands added from data (`docs/CATALOG-EXPANSION.md`).
- **Price history:** a chart on the product page from `dp_price_history`.
  - Pure `priceHistorySeries()` keeps only the shown currency and variant (sku). Mixing them would draw changes that never happened.
  - At least two observations, or no chart. No chart when the price is withheld.
  - Server-rendered SVG, a native tooltip per point and a table view. It states "not a complete history".
  - Screenshots: `docs/screenshots/price-history/` (320–1440, no overflow).
- **Test clicks:** kept, not deleted. Migration `20261123000000_click_test_flag.sql` (additive) adds `is_test`, and `dp_dashboard` skips flagged rows.
  - Before applying it live, the live `dp_dashboard` was compared with the repository: same logic, without the SQL comments.
  - Applied to `kjkkuhqebtyfohhvwnfs`; rows 2 and 3 are flagged.
- **Link checks:** 40 per run (was 25). 311 of 873 published links had never been checked.
- **Home hero:** the dated 11.11 slide ended on 19 Nov and left the hero empty whenever no category was live. 9 e2e tests failed on `main` for this reason. An evergreen catalog slide (no offer or price claim) now shows when there is no other slide.
- **Tests:** unit 141/141 · e2e 49/49 (local, preinstalled Chromium) · typecheck and build OK.

**NOT VERIFIED:** how many products the new terms publish (next discovery after merge).

## 2026-11-23 (2) · Merge #37, canonical fix, structured data, post drafts
- **#37 merged** after the `verify` check passed. Live checks: `/og.png` 200, and product 1005005912594648 shows the chart with 14 checks. All 873 published products have at least 2 matching observations, so every one gets a chart.
- **Traffic, not tracking:** one production test click (`/go/1005005912594648`, 307) wrote row 9 within a second. It is flagged `is_test`. So the 8 rows reflect real (low) traffic, not a recording failure.
  - Vercel logs and pageviews were not reachable: the connector only exposes the team's `mortgai` project, which is off-limits.
- **SEO bug, fixed:** every production canonical and `og:image` pointed at the deployment URL `…-13yelf8q1.vercel.app`, because `DEALPILOT_SITE_URL` is unset and the code fell back to `VERCEL_URL`.
  - `lib/site-url.ts` is now the one public origin for metadata, robots and the sitemap. It is `DEALPILOT_SITE_URL` if set (https, no path), else the production alias.
- **JSON-LD:**
  - Product + BreadcrumbList on product pages. The Offer appears only for a current price in its own currency. No rating, review or availability.
  - BreadcrumbList + ItemList on brand pages.
- **Price history** is cached per product under the store tag (invalidated after every job).
- **Channel post drafts** on `/admin/channels`: 5 products per channel, rotated daily, from the cached catalog.
  - Each draft shows the price with its check time and "may have changed", the provider-sales label, the affiliate disclosure, and a product-page link with `utm_source`.
  - Nothing is sent.
- Screenshots: `docs/screenshots/price-history/history-1920.png`, `hero-fallback-{390,1440}.png`.
- **Tests:** unit 148/148 · e2e 51/51 (local) · typecheck and build OK.

## 2026-11-23 (3) · "Showroom" redesign (branch `design/dealpilot-showroom-20261123`)
Owner request: a redesign of the public site. Keeps the approved tokens (ink, paper, highlighter yellow), the logo and every honesty rule; changes layout, hierarchy and the brand-first structure. One new layer, `app/showroom.css`, loaded last; admin (`dp-*`) untouched.
- **Home:** dark full-bleed hero with a "brand wall" (the 9 brands with the most listed products, real counts), an in-hero search (desktop/tablet), popular-brand chips and a facts strip. New **brand shelves**: the top 4 brands by listed products, each with its 4 best sellers (provider sales order, labelled "not a quality ranking"), price with its check time. Brand directory tiles show product counts. Categories in a 3/2/1 grid. "How it works" is a dark band.
- **Product card:** inset image well, 2-line title clamp, larger price, separators; 4/3/2 columns (was 5+3 at 1440).
- **Brand page:** header band with the logo and catalog stats. Brands index: larger cards.
- Copy constraints kept: h1 contains "מותגים מוכרים" and "קונים עם יותר מידע"; section heading "המותגים שאתם מכירים" kept.
- **Checks:** typecheck and build OK · unit 148/148 · e2e 52/52 · no horizontal overflow at 320/375/768/1024/1440/1920 on home, brands, brand, deals · axe WCAG 2.1 AA 0 violations at 375 and 1440 (one 70mai contrast issue on the shelf header found and fixed).
- Screenshots (fixture catalog, placeholder images): `docs/screenshots/showroom/`.

**NOT VERIFIED:** real product images and live data (sandbox cannot reach AliExpress CDNs or the Vercel deployment). Mobile LCP not re-measured; the hero h1 is still the LCP candidate and no hero image was added.

## 2026-11-23 (4) · Showroom round 2 (owner approved all six improvements)
- **Product page:** brand logo chip; larger receipt and CTA; three short assurance lines under the CTA (price check time, import-tax estimate, payment on AliExpress); sticky gallery on desktop; mobile buy bar with price, "reported · final at checkout" and a yellow CTA. Still exactly one "לבדיקת המוצר" link (the buy bar stays `aria-hidden`, `tabindex=-1`).
- **Same-brand comparison:** "דגמים של X באותה קטגוריה" table (current product first, then up to 5 peers by ILS price). Shows only the provider price with its check time and reported sales; no ranking. Cards on phones. Pure helper `lib/dealpilot/brand-compare.ts` + `tests/brand-compare.test.mjs`.
- **More from the brand:** up to 4 products of the same brand in other categories; "similar in category" no longer repeats them.
- **Brand page:** uses `CatalogBrowser` (`lockedBrand`, `hideHead`): 24 per page, category tabs limited to the brand, search, sort, tax filter, pager.
- **Brand filter on /deals and /search:** row of brand logo chips with counts, `?brand=slug` (only known slugs pass `parseViewParams`; kept by every tab, sort and page link). Compact on phones so the first product still starts in the first screen at 320×568 (owner rule 2026-11-17).
- **Polish:** current section marked in the header (`aria-current`); categories page shows product counts and brands per category; 404/error as cards (also fixed an invisible "חיפוש" label on the 404 page, `button { color: inherit }` from globals.css); loading skeleton matches the cards.
- **Checks:** typecheck and build OK · unit 150/150 · e2e 52/52 · no overflow at 320–1920 · axe WCAG 2.1 AA 0 violations on 9 pages at 375 and 1440 (two brand-accent contrast issues found and fixed).
- Screenshots: `docs/screenshots/showroom/r2-*`.

**NOT VERIFIED:** real images and data on a Vercel Preview (see below).

## 2026-11-23 (5) · Owner feedback on the Preview
- Hero facts strip removed (owner: unnecessary; it also showed "0 מחירים עם בדיקה עדכנית" while prices awaited a refresh).
- Brand tiles (home directory and hero wall) made even: fixed tile height, a fixed logo box, mark-type logos in a row (mark + name) so they match wordmark height, counts on one line; an incomplete last row is centred. Hero wall no longer staggered.
- Checks: unit 150/150 · e2e 52/52 · axe 0 on home at 375/1440 · no overflow.

## 2026-11-23 (6) · Missing prices
Owner: some products show no price. Findings (live DB `kjkkuhqebtyfohhvwnfs`, read-only queries):
- All 873 published rows had a stored price observed within 30 h, but the Preview counted **0** prices as current. A first guess (a low `DEALPILOT_PRICE_MAX_AGE_HOURS`) was wrong: the owner confirmed the variable does not exist.
- Live check after the manual refresh (13:10 UTC): **Production `/deals` shows a price on every card** ("המחיר נבדק בשעה האחרונה"). **Preview `/deals` shows none** ("אין מחיר עדכני" on every card, provider data "מ־16.11.2026"). Same code path, same database, so the gap is the Preview deployment's data, most likely its Supabase variables not being enabled for the Preview environment and an old cached catalog being served. NOT VERIFIED: Vercel env scopes are not readable from the session. Production is not affected.
- The "every 4 h" refresh actually ran 8–12 h apart (GitHub delays scheduled runs), ~400–500 products per run.
- Done now: two manual runs of the refresh workflow (workflow_dispatch, normal budgeted job): 872 of 873 published prices observed within the last hour.
- Workflow change (takes effect after merge, schedules run from `main`): every 2 h, two price passes per run (covers the whole catalog).
- The price policy is unchanged: a price older than the limit is still withheld, never shown as current.

## 2026-11-30 · Quick wins from the owner's review list
- **Consent banner:** restyled on the showroom tokens (no inline styles). The floating "העדפות מדידה" button is gone; it now lives in the footer (and on /privacy) and reopens the banner, which shows the current choice. On product pages (mobile) the banner sits above the buy bar.
  - Checked at 320/375/390/768/1024/1440/1920: no horizontal overflow, 0 fixed buttons after a choice, the buy-bar CTA is not covered (including with the banner open at 320×568), the footer button reopens the banner.
- **Cost calculator:** price, quantity and shipping are shown; discount, other items, insurance, handling and the USD rate are under "אפשרויות מתקדמות" (3 → 8 fields when opened). Price stays visible because the variant price often differs from the listed one.
- **Display titles:** measured on the 1,226 live published rows (read-only query): titles that fell back to the raw seller text went from **313 (25.5%) to 66 (5.4%)**. Added cycling, outdoor, creator-gear, 3D-printing, adapter, speaker and watch types, plus Ulanzi and CMF/Nothing model names. No previously normalised title fell back. Every changed title was reviewed by hand. Bike-only words need a bike word in the title ("מנעול קפיצה" is a mistranslated jump starter).
  - Dreame/Roborock have **0** published products today, so they were not the bottleneck.
- **Dead code:** removed `app/api/dealpilot/stats/route.ts` (hard-coded TRACKING_DISABLED) and `app/click-stats.tsx` (no importer). The proxy still returns 401 for `/api/dealpilot/*`.
- **README:** 30 h price age (was 48 h), >500 sales (was >5,000), the catalog-status report is gone.
- **Tests:** typecheck and build OK · unit 161/161 · e2e 33 passed, 7 failed, 12 did not run. **The same 7 fail on the unchanged base commit** (currency text "₪ 715.00" vs the expected "₪715", a header check), so they were not caused by this change. NOT FIXED here.
- Screenshots: `docs/screenshots/quick-wins/`.

**NOT VERIFIED:** live Vercel Preview; real product images (blocked in the sandbox).

## 2026-12-01 · Impeccable audit: two small fixes
Audit of production `/` and `/products/1005005912594648` at 320/390/1280 (Impeccable detector + Playwright probe): 13/20. Fixed now:
- **Price-check table contrast** (`.bl-history-table`, product page): legacy `globals.css` th/td defaults leaked in (9–10px #777c93 headers 4.03:1, #73778f cells 4.41:1, below WCAG AA). Now headers 12px `--bl-ink-2` (10.25:1), cells `--bl-ink` (18.45:1). Verified by applying the new rules to the production page.
- **Consent banner on phones** (<720px, `.dp-consent`): one compact action row. Height at 320px 204 → 117px, at 390px 135 → 117px; buttons stay 44px tall. Verified on a local production build. Product pages keep the existing buy-bar offset.
- **Tests:** typecheck OK · unit 176/176 · build OK · e2e 53 passed, 1 failed, 3 did not run. The failure (`catalog-store-flow.spec.ts:172`, admin 30-day clicks shows "0") also fails on the unchanged base. NOT FIXED here. Run e2e with `DEALPILOT_CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` (pinned Playwright expects another headless shell).
- **Open from the audit:** carousel dots 9x9 px, 20–23px links, 10–11px text, home first screen (campaign before value proposition), six layered global stylesheets.

## 2026-12-01 (2) · Touch targets, 12px text floor, phone hero
Second pass on the same audit (CSS only, `app/showroom.css` end block). Measured on the production pages with the new rules applied, at 320/390/768/1280/1920:
- **Text under 12px:** home 17–26 → 0, product 8 → 0 (calculator hint, compare table, brand-wall counts, mini-card freshness, campaign note).
- **Targets under 24px:** home at 320 17 → 1, product at 320 24 → 6. Carousel dots now 24px hit areas around the same 9px dot; breadcrumbs, topline, trust and footnote links ≥24px; price-table summary 41px; calculator checkbox row 44px; footer rows 32px on phones. Left as is: one-line card/table title links (20–21px, spaced apart, spacing exception).
- **Phone hero:** the brand chips duplicated the brand wall below; hidden ≤720px. Hero CTA bottom at 390px 874 → 789 (visible in the first screen once the consent choice is made).
- **Tests:** typecheck OK · unit 176/176 · build OK · e2e 53 passed, 1 failed (same pre-existing admin-clicks failure), 3 did not run. A first run caught the topline growing 4px (first product 0.3px past the 320x568 line); fixed by trimming the bar padding, not the test.
- **Open:** campaign banner still precedes the value proposition on phones (needs an owner decision); six layered global stylesheets.

## 2026-12-02 — FIT pilot hardening (branch feature/tachles-fit-pilot)
- Reviews bound to product id + SKU + exact model + accessory kind; verified offers only; variant name shown with the price.
- `B106GL` (Xiaomi S10 device code) removed as a mop "part number"; device codes are never part evidence.
- Catalog read limit 1200 → 2000 (1,242 published; 42 were silently dropped); truncation is logged and marked partial.
- `/fit` gated in `proxy.ts` (real 404 in production for non-admins; the page-level notFound streamed with 200).
- e2e consent test updated for the no-unsolicited-prompt decision. Runbook: `docs/FIT-PILOT.md`.

## 2026-12-06 · "The site is slow": measurement and region move
Measured production (`affiliate-product-comparison-websit.vercel.app`) from the session container (US), Playwright, mobile 390px:
- Server TTFB 0.15–0.26 s on 13 public routes, repeated. HTML is never cached (`force-dynamic`, `no-store`); data reads use the Data Cache.
- Unthrottled: home LCP 2.2 s (mobile) / 1.4 s (desktop); /deals 0.9 s; product 0.8 s. Slow 4G + 4× CPU: home LCP 2.9–3.2 s (hero AliExpress image, 21 KB), deals → product click 0.9–1.4 s.
- Home makes ~23 router prefetches (≈246 KB, each a function call). Blocking them changed LCP by ~0.1–0.3 s (noisy). Preconnect + fetchpriority on the hero image: no measurable gain (A/B, 5 runs each). Neither changed.
- **Region mismatch:** functions run in `iad1` (US East, `x-vercel-id`), the database is `eu-central-1` (Frankfurt), visitors are in Israel. Every uncached DB read crosses the Atlantic, and every page request from Israel goes to the US.
- Change: `vercel.json` `"regions": ["fra1"]` (functions next to the DB and ~1,000 km closer to Israel). NOT VERIFIED: the gain from Israel cannot be measured from this container, and the Vercel project is not visible to the session's Vercel access. Takes effect only after merge to `main`. Revert = remove the line.

## 2026-12-06 (2) · Technology first on home and /deals (owner request)
Rule: on browse views (no search words, no category chosen, no price sort) technology comes first; the existing order applies inside each group. Nothing is hidden, totals are unchanged.
- **KSP** (`dp_offers_public_page`, migration `20261206120000_ksp_tech_first.sql`): optional `prefer` array; the app sends `PRIORITY_TC` = tech, audio, tv (`lib/providers/taxonomy.ts`). Applies to relevance/discount/new sorts only. Without the argument the function behaves as before, so code and migration can ship in either order.
- **AliExpress** (`filterCatalog`, default "מומלץ" sort, now labelled "טכנולוגיה קודם"; home best sellers, hero collage, shelves source): `techFirst`, stable.
- Home category row: tech, audio, charging first.
- Live data preview (read-only query): home "מבצעים חמים" today = 4 identical Guro kettle trivets (kitchen, 74%); after = SpeedLink gamepad/keyboard/mice (tech, 58–68%). KSP published: kids 9,277 · tech 6,945 · audio 1,622 · tv 48. AliExpress published: tech 986 of 1,234.
- Open (not changed): the same product appears under several KSP ids (identical names), so a 4-card strip can show duplicates.
- Tests: unit 240/240 (2 new: SQL ordering in pglite, AliExpress order) · typecheck · build · e2e 63 passed, 1 failed (`ksp-catalog.spec.ts:151`, admin clicks report). It fails the same way on unchanged `main`, so it was already failing. NOT FIXED here.
- Migration applied to `dealpilot` (eu-central-1) on 2026-12-06 with owner approval, after checking the live function matched `20261204000000_ksp_no_expiry.sql` (md5 of the body). Verified on the live DB: without `prefer` the old order (4× Guro trivets); with it, hot deals = SpeedLink gamepad/keyboard/mice, Israel picks = Xiaomi car charger, webcam, Logitech gamepad, Lenovo mouse; totals unchanged (23,837 sale / 45,641 all); a search ("לגו") ignores the preference; anon still has no execute; ~0.2 s warm with or without it. Production code (main) does not send `prefer` until PR #58 is merged. Rollback: re-apply the function body from `20261204000000_ksp_no_expiry.sql`.
- **Incident, same day:** the owner saw no change on the Preview. Supabase logs: 6 of 17 RPC calls at 09:08 UTC failed with `57014 statement timeout` (8 s, `authenticator`). Those were the only RPC errors in the past 24 h, all right after the function was replaced. Rolled back to the `ksp_no_expiry` body at once (md5 verified). Measured: a cold first call takes ~2.5 s with or without `prefer`, warm 0.2 s for both variants. Most likely cause (not proven): a cold start right after the replace, with ~5 parallel calls from one page view. Re-applied with `prefer ? tc_category` (jsonb operator, no array build), then warmed every call shape the pages send: 0.2–0.55 s each. Production calls (no `prefer`) return the old order. Lesson: after replacing a hot function, warm it and watch the logs before telling anyone to check.
- Noticed, not changed: a search for "לגו" returns Palmers body lotion (KSP search quality, existing behaviour).

## 2026-12-06 (3) · TACHLES FIT engine (branch feature/tachles-fit)
- Public `/fit` with a deterministic matcher: 3 brands, 71 models, 7 kinds; verified only from manufacturer part numbers or admin approval, possible when the seller names the model (labelled).
- Owner decisions: third-party parts only in FIT and marked; possible matches shown with a clear label; FIT order threshold 100 (catalog stays 500).
- Migration `20261207120000_fit_engine.sql` (additive): decisions, matches, events; candidates/sync/stats RPCs; `dp_due_for_price` also re-checks FIT-matched products. Not applied to production yet (needs owner approval).
- Admin `/admin/fit`: review queue, corrections, unmatched accessories, stats, clicks by model and kind.
- Tests: `tests/fit-match.test.mjs` (12), `tests/fit-db.test.mjs` (5), `tests/e2e/fit.spec.ts` (6). Full unit suite 257/257, build OK.
- Matcher dry run on 283 real production candidate titles: 260 accessories, 187 with a model, 62 models, 0 verified (no part numbers in titles).

## 2026-12-13 · TACHLES 2.0 discovery (branch feature/tachles-2-discovery-mvp)
- Docs only: `docs/tachles-2/01..13`. No code, DB or deploy changes; no merge.
- Evidence: read-only queries on the `dealpilot` Supabase project, repo audit, US-only web search. Search volumes, live site, analytics: NOT MEASURED/NOT TESTED.
- Finding: 27 real clicks since 2026-11-16, 0 provider reports; `dp_page_views` counts list impressions for CTR, not visitors; price-refresh workflow runs every 8–16 h, not 4.
- Recommendation: limited GO (experiment on existing mission templates), not a full build. Home prototype deferred.

## 2026-12-13 (2) · TACHLES 2.0: owner decision FULL GO
- Owner overrides the analyst's limited GO. Discovery findings (docs/tachles-2/01–13) stay as the record; roadmap and rules in `docs/tachles-2/14`.
- Baseline on the branch before changes: typecheck clean, 281/281 tests, build OK.
- Slice 1 done: `lib/tachles/intent.ts` unified intent router (pure, no AI), 8 tests. Engines not built (CHECK, HOME) degrade to catalog search and say so.
- Slice 2 (partial): `/start` unified entry (server page, noindex, no client JS) over the intent router; engines shown with honest availability. Playwright 8/8 at 320–1920, no console errors; found and fixed an unreadable CTA (inherited link colour) from the screenshots. Full design system and site redesign NOT done.
- Slice 3/6 (core only): `lib/tachles/basket.ts` (ILS+fresh price policy, budget, trim suggestion, URL share state) and `readiness.ts`; 14 tests. No UI, not wired to catalog data.
- Suite: typecheck clean, 295/295 unit tests, build OK.

## 2026-12-13 — TACHLES PROJECT slice
- נוסף `/project/[id]` (שאלון, כמויות, "יש לי כבר", תקציב, שיתוף ב-URL, מצב מוכנות), הנתב מפנה אליו. הצעות רכישה מוצגות רק עם מחיר ILS טרי; אחרת "אין הצעת רכישה מאומתת".
- אומת: typecheck, 312/312 יחידה, build, Playwright 16/16 (320–1920px). לא אומת: פרודקשן, lint.
- פתוח: ראו `docs/tachles-2/15-capability-matrix.md`.

## 2026-12-13 (3) · TACHLES 2.0 FULL GO execution round
- נבנו: CHECK (`/check`, גרף היסטוריית מחיר, "אין מספיק נתונים" כשחסר), HOME (`/home`, מקומי בדפדפן, ייצוא/ייבוא/מחיקה), הרחבות FIT (מחיר ליחידה, מק"ט, וריאנטים דומים, קישור ל-CHECK), שכבת specs + אדמין `/admin/specs`, מרכז `/admin/tachles`, מעקב אירועים אנונימי `/api/track`, מערכת עיצוב v1 (`app/ds.css`, `/design`) וניווט צרכני אחד, 3 תבניות PROJECT בטיוטה, טקסט חופשי ושילוח+מס ב-PROJECT.
- אומת: typecheck, lint:tachles (0/0), 327/327 יחידה, build, Playwright תרחישים 20/20, בדיקת מיגרציה על PostgreSQL 16 אמיתי (RLS, הרשאות, אינדקס, rollback).
- Lint מלא (`npm run lint`): בסיס קיים 37 שגיאות/119 אזהרות בקבצים ישנים; לא שונו.
- לא נבדק/חסום: פרודקשן, Search Console (ראו 16), Supabase אמיתי/branch (עולה כסף), הכנסות מאומתות (לא ידוע, לא אפס), Figma (קריאה בלבד).
- לא בוצע: merge, deploy, מיגרציה בפרודקשן.

## 2026-12-14 — Redesign (home, search/deals, category, product, PROJECT, FIT)
- `app/redesign.css` (loaded last) replaces the hard-shadow "price tag" look of `atelier.css` with the calm design-system look: hairline borders, soft elevation, 18–22px radii, one dark primary button, responsive `auto-fill` listing grid, gated hover lift, press `scale(.97)`, reduced-motion safe.
- Home: search hero → model browser → four engine cards (`app/home-engines.tsx`: plan / check / FIT / home) → principles strip (price from provider with update time, verified match with source, clicks ≠ purchases, link to /disclosure). No numbers or claims added.
- Contrast fixes: PROJECT "הבינו אותי" and FIT "בואו נראה מה מתאים" were dark/low-contrast because `.fp button { color: inherit }` out-ranked single-class button rules; restated with higher specificity.
- Verified: typecheck, lint 0/0, unit 327/327, build, full Playwright 146/146; screenshots 320/390/768/1440/1920 with no horizontal overflow (only console errors: provider image hosts blocked by sandbox proxy).

## 2026-12-14 · TACHLES 2.0: final gate on commit 5da54d8 (branch feature/tachles-2-discovery-mvp)
Gate results (one commit, all rerun after the last code change):
- typecheck clean; `npm run lint` 0 warnings; unit 367/367; production build and demo build (`build:demo`) OK.
- Playwright full suite 178/178 (includes demo-preview 7, hand-off 4, admin-commissions 3, axe 18, mobile/RTL 320-1920 checks).
- Real PostgreSQL 16: all migrations, RLS/permission tests, rollback + re-apply for specs/events and commission imports: ALL CHECKS PASSED.
- axe-core (WCAG 2.0/2.1 A+AA): no serious/critical on 9 pages x 2 widths after fixes (in-text link underline, discount badge and card button contrast).

Delivered this round: MONA record-only docs; demo/catalog preview modes; engine hand-off; ten templates behind a readiness gate; commission import (test env only); per-result search relevance; 20-scenario report (not commercially verified); intent routing fixes.

Backlog / open (owner or access needed):
- Vercel Preview project creation (blocked 403) - doc 22 steps.
- May Financial repo creation (blocked 403) - export bundle + SEPARATION.md on `feature/tachles-repository-isolation`.
- Apply commission migration `20261214120000` to production: needs approval.
- Dedicated read-only DB role for CATALOG PREVIEW: needs approval.
- Real prices/images/links and commercial scenario verification: no provider access here.
- Original illustration system; visual redesign of admin, watchlist, compare pages; manual screen-reader test; pglite demo on Vercel serverless untested.
- Search Console token verification (doc 16/19).

## 2026-12-14 · BLOCKER RESOLUTION (base commit b6f1aee + docs commit)
- Browser-only preview: .github/preview-deploy.yml (push trigger on .github/preview-trigger.txt + dispatch; one secret VERCEL_TOKEN), .devcontainer for Codespaces. Not run for real (no token). Smoke checks (noindex, /admin 404, cron 404) verified locally. docs/tachles-2/30.
- dp_preview_ro revision 2: no table/column access; 7 STABLE SECURITY DEFINER wrappers in dp_preview strip commission/fields/internal keys; app uses begin read only. PG16: role, permissions, PUBLIC/inherited, definer inventory, app-path login, rollback, re-apply: PASS. Not tested on a real Supabase (PG17) project.
- Commission rollback is non-destructive (moves to dp_archive) + restore script: PG16 PASS (data preserved, restore twice, archive not reachable by anon). Migration NOT applied.
- Real catalog read-only audit (docs 29, 31): KSP offers all stale from 2026-12-02, will leave storefront 2026-12-16; FIT 0 verified; home/garden coverage ~0 on AliExpress.
- Gate on one commit: typecheck, lint 0 warnings, unit 371/371, prod+demo builds, Playwright 195/195 (incl. axe 18, keyboard, readiness, commissions), PG16 migration+role checks, npm audit prod 0 vulnerabilities, secret grep clean. NOT run: real Vercel deploy, real Supabase role test, manual screen reader, scenario validation on real catalog in a browser.

## 2026-12-14 · Approvals & execution round
- Role dp_preview_ro v3 (explicit top-level/nested output allowlist + input allowlist, future-key tests), not applied.
- Preview workflow: flag fixed to `--environment=preview` (verified against vercel@69.1.0), docs verified.
- KSP import: 5,000-row files via chunking/progress/resume; 50k design (doc 37).
- PROJECT↔KSP lines (25 components, name rules tested on real names), gap list by rule coverage (doc 39), FIT listing-identity distinction.
- KSP FIT migration NOT applied: no backup available (Supabase Free). See doc 38.
- Gate on this commit: typecheck, lint 0, unit 397/397, prod+demo build, Playwright 195/195, PG16 migration + role checks.

## 2026-12-28 · Click counting skips automated requests
- Found in the `dealpilot` data: of 27 non-test clicks, 9 (ids 19-27) fell within 10 s on 2026-12-06 and 2 (ids 29-30) within 0.5 s. That looks automated; the source is unknown.
- `lib/click-filter.ts`: bots, link previewers, headless browsers, prefetch and HEAD requests are still redirected but not counted (`/go/[id]`, `/go/ksp/[uin]`, `/go/promotion/[id]`). A bot with an ordinary browser user agent is still counted.
- Old rows unchanged. Not counted today (needs a migration): views of `/fit` and `/products/ksp/*`.

## 2026-12-28 · Views of TACHLES FIT pages (for the two-week traffic test)
- `/fit` and model pages count one anonymous view per browser session (`/go/fit`, `/go/fit/<brand>/<model>`); the admin report joins them with that model's clicks.
- Migration `20261228100000_fit_views.sql` (widens the page check and replaces `dp_record_view`, `dp_performance_report`). NOT applied to production. Until it is, FIT views are dropped silently.
- Verified: unit 413/413 (412 + the FIT report test, rerun alone after its fix), typecheck, build, Playwright 197/197.

## 2026-12-30 · FIT model page on phones: parts and buy button first
- Model switcher closed by default (open when there is nothing to show); phone cards use an 88px thumbnail; price and buy come right after the match label; filter chips scroll in one row each.
- Measured at 390x844 on the live X40 Ultra page with the new CSS applied: first buy button bottom 1769px -> 809px, page 28,236px -> 19,186px. The cookie banner still covers the bottom on a first visit.
- Verified: typecheck, unit 413/413, builds, Playwright 198/198. Not deployed.
- Traffic test: no real visit counted by 2026-12-30 12:23 UTC. Test views to subtract: /go/fit/roborock/s5 (12-28), /go/fit/dreame/x40-ultra (12-30).
