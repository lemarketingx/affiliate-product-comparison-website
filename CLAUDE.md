# CLAUDE.md — working rules for this repository

Hebrew RTL, mobile-first Israeli shopping-intelligence site on AliExpress Affiliate data (working name DealPilot).
Vision: `PRODUCT-VISION.md` · current task: `SPEC.md` (M1 archived in `docs/SPEC-M1-catalog.md`) · backlog: `TASKS.md` · log: `PROGRESS.md` · deep docs: `docs/`.

## Architecture
- Next.js 16 App Router + TypeScript, deployed on Vercel (Hobby: cron at most daily, 100 deploys/day).
- `lib/aliexpress/` — signed Affiliate API client (`affiliate.ts`, server-only), pure normaliser (`normalize.ts`), public rules (`catalog-build.ts` → `publicRejections`).
- `lib/catalog-store/` — persistent catalog. `pipeline.ts` (pure: discover → validate → dedupe → ingest → price refresh), `price-view.ts` (pure price policy and diagnostics), `server.ts` (Supabase RPC adapter, jobs, cached reads).
- `supabase/migrations/*.sql` — the only schema source. All writes go through `dp_*` SQL functions (one jsonb arg); service role only; RLS on.
- `getCatalog()` in `lib/aliexpress/catalog.ts` reads the database when `DEALPILOT_SUPABASE_*` is set, otherwise the legacy live cached build.
- Jobs: `GET /api/cron/catalog?job=discover|prices|links` (three daily crons, Bearer `CRON_SECRET`, fails closed). One job at a time (DB lock → 409). Admin: `/admin/catalog`, `POST /api/admin/catalog`.
- AliExpress calls are paced ≥ 1.1 s (`lib/aliexpress/pacer.ts`); never add unpaced provider calls. productdetail.get parameters: `lib/aliexpress/detail-profiles.ts` (tracking_id is rejected there).
- `proxy.ts` guards `/admin`, `/api/admin`, `/api/dealpilot` (GitHub OAuth allowlist). Do not put cron routes under those paths.

## Commands
```sh
npm ci
npm run typecheck
npm test            # node:test, imports .ts directly; pglite runs the real SQL
npm run build
npm run test:e2e    # Playwright; use the preinstalled Chromium, do not run `playwright install`
```

## Git
- Work on the assigned feature branch; never push to `main`, never force-push shared branches, never rewrite another agent's branch.
- Small, verified commits. No PR unless the owner asks. Do not merge/rebase other open PRs (#3, #16, #19) into your work.

## Security
- Secrets only in Vercel env vars. Never commit, log or echo keys. Never `NEXT_PUBLIC_` a secret.
- Never use the mortgage Supabase projects (`mortgai`, `kesher-mortgage-partners`) or the `mortgai` Vercel project.
- Provider/database error text is never forwarded to visitors; return short codes.
- `/go/[id]` only redirects to affiliate links stored for a published product, or (TACHLES FIT, owner decision 2026-12-06) for a product FIT shows with a model match; never to a visitor-supplied URL.

## Price policy
- Show only a provider-returned price, with its source field, currency and observation time.
- A price older than `DEALPILOT_PRICE_MAX_AGE_HOURS` (default 30; was 48 until 2026-11-17) is withheld, never shown as current. Above 12 h the storefront says it may have changed.
- Prices are re-checked by product ID every 4 h (`.github/workflows/price-refresh.yml`, needs repo secret `DEALPILOT_CRON_SECRET`) plus the daily Vercel cron; min re-check age 2 h.
- Never invent prices, discounts, availability, warranty, ratings, sales, savings or official-store status.
- Never label a USD amount as ILS. Never convert a positive-feedback % into stars.
- Price refresh is a scheduled, budgeted job — never a provider call per page view.
- KSP offers (`dp_provider_offers`, owner decisions 2026-12-03): the stored KSP price is always shown (never as "verified"); source, update time and the affiliate disclosure appear once per listing (`OfferListingNote`), not on every card. Previous price and discount only when KSP gave a higher list price. KSP offers are NOT hidden by price age (migration 20261204000000_ksp_no_expiry.sql for the listing, 20261215100000_ksp_fit_no_expiry.sql for FIT; owner decision, confirmed 2026-12-15). KSP has no price API for us, so prices change only on a manual import: the stored price is always shown with its update time, never as verified, and never re-dated without a real import. Age is reported, not enforced: admin alert from 7 days, and the daily `provider-freshness.yml` workflow fails (GitHub emails the owner) at 7 days (warn) and 14 days (critical) without a price import (`/api/cron/catalog?job=freshness`). Publishing needs price, KSP image, valid name, category and a non-restricted product (`dp_offer_publish_eligible`; pharmacy, tobacco, vape, adult, weapons, alcohol are held). The catalog is paged in the DB (48/page, `dp_offers_public_page`); never load the whole catalog into a page. Owner decisions 2026-12-03: a previous price above 4× the price (discount > 75%) is never shown (stored, not displayed; `discount_pct` is null). Pharmacy offers publish only for known care brands without medical terms (`dp_offer_care_brand`, `dp_offer_medical`). KSP links are `rel="sponsored noopener"` (KSP requires follow links: never add nofollow). KSP images are not stored locally without KSP's written approval. Never scrape KSP or bypass its geo-block. The rules above stay for AliExpress.

## TACHLES FIT (`/fit`, docs/TACHLES-FIT.md)
- Deterministic matcher only (`lib/fit/match.ts`); reference brands, models, kinds and manufacturer part numbers in `lib/fit/reference.ts`. No AI-generated facts.
- Levels: verified = manufacturer SKU in the listing for the exact model and kind per the manufacturer's own page (`lib/fit/evidence.ts`, built by `scripts/fit-evidence.mjs`) or admin approval; never seller words, orders, ratings, similarity or AI; possible = seller names the model (labelled "תואם לפי הצהרת המוכר: בדקו התאמה לפני הרכישה"); otherwise not shown. Never show possible as certain, never call a part "original" without a decision.
- Third-party parts (rejected only for brand/sales, >= 100 orders) appear only in FIT, marked; the general catalog rules are unchanged.
- FIT lists only products with a current price (owner decision 2026-12-06); unpriced matches stay in the price queue and return once re-checked. No match tally on pages.
- Model pages are indexed only with >= 3 matching products (`SEO_MIN_PRODUCTS`) and content of their own (`seoIndex`: a model whose products and manufacturer parts equal an indexed model's stays reachable, noindex); filtered views are noindex.
- Admin: `/admin/fit`, `POST /api/admin/fit`. Matches are re-synced after the daily discover job (no extra provider calls). `dp_fit_sync` refuses empty, malformed or unknown-product input and, except for an admin "sync now", a set under half the stored one; admin decisions (`dp_fit_decisions`) are never touched by a sync.
- FIT purchase clicks (AliExpress and KSP) are recorded as `/go/fit/{brand}/{model}/{kind}`; the provider column tells the store.

## Data policy
- A product is identified by (source, product_id); upserts only, no duplicates.
- Quality before quantity: never relax `publicRejections` to hit the 50/day target; report the shortfall.
- Clicks ≠ conversions ≠ commissions. Only provider-verified reports may be shown as revenue.
- Views for CTR (`dp_page_views` via `POST /api/view`) are anonymous daily counts: no IP, cookie, user agent or visitor id.

## Testing requirements
- Every change: typecheck + unit tests + build. UI changes: Playwright/browser screenshots at 320–1920px.
- Fixture tests prove code paths, not live integrations. Report live checks as PASS only with real evidence; otherwise BLOCKED / NOT TESTED.
- Never weaken or delete a correct test to make it pass.

## Standing rule: website design and build
Whenever a task builds, designs, redesigns or restyles any page or site (layout, visuals, UI, motion), always do the following. Owner-authorized permanent rule that applies to every site.
- Invoke the `taste-skill` skill (`.claude/skills/taste-skill`) for design direction and the anti-slop checks.
- Invoke the `emil-design-eng` skill (`.claude/skills/emil-design-eng`) for interaction, animation and UI polish.
- If a Figma link or file is involved, use the Figma MCP (`figma` in `.mcp.json`).
- Verify in a real browser with the Playwright MCP (`playwright` in `.mcp.json`) or the existing `npm run test:e2e`: screenshots at 320–1920px, no console errors. Use the preinstalled Chromium; do not run `playwright install`.
- The skills never override this file's rules: Hebrew RTL, mobile-first, price policy, no invented prices/discounts/ratings, affiliate disclosure, security. If they conflict, this file wins.
- Do not mix this site's data or credentials with the mortgage site.
