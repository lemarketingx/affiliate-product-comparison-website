# 20. Launch readiness matrix (2026-12-14, updated)

**Verdict: NOT ready to launch.** The product opens and works end to end on fixtures and on synthetic demo data. Nothing has been verified against real provider data (prices, images, links, orders).

| Area | Status | Evidence / gap |
|---|---|---|
| Four engines (PROJECT, FIT, CHECK, HOME) | WORKS on fixtures/demo | e2e; hand-off keeps budget, model, part, project, requirements and the way back (`lib/tachles/handoff.ts`, 7 unit + 4 e2e). PROJECT→CHECK→back: unit only |
| Demo Preview (`DEALPILOT_DEMO_MODE=1`) | BUILT, NOT DEPLOYED | own build (`build:demo`), pglite in-process, no network, banner, noindex, admin/cron closed, writes refused; 7 e2e. Not tested on Vercel serverless |
| Catalog Preview (`DEALPILOT_PREVIEW_MODE=catalog`) | CODE ONLY | read-only RPC allowlist, writes refused. Never run against a real DB; needs a dedicated read-only role (owner approval) |
| Templates (10 requested) | DONE behind a gate | `lib/tachles/template-gate.ts` (4 tests); all ten pass and are approved by `owner-request:readiness-gate`, revocable. Content is questionnaires, things to measure and "when not to do it yourself"; no invented quantities or fits |
| Commission import | DONE in test env | CSV + xlsx, mapping, preview, duplicates, cancellations, original currency, ILS only with verified rate+source+date, history, error CSV, dashboard. PG16 + rollback + pglite + e2e pass. **Migration `20261214120000` NOT applied to production** (needs approval) |
| Search relevance explanation | DONE | `lib/tachles/relevance.ts`; says "search relevance only", never "fits"; unit + e2e |
| 20 commercial scenarios | ROUTING VERIFIED, **NOT COMMERCIALLY VERIFIED** | `23-commercial-scenarios.md` |
| Accessibility | axe 4.10 PASS (serious/critical) on 9 pages x 2 widths, demo build | fixed link-in-text underline, discount badge and card button contrast. Moderate/minor not triaged. Not a manual screen-reader test |
| Admin screens (visual) | NOT TESTED visually | functional e2e only; blocked in preview by design |
| Original visual language / full redesign of admin, watchlist, compare | NOT DONE | calm DS + icons only |
| Real images, prices, availability, affiliate links | NOT TESTED | no provider access here |
| Vercel Preview | BLOCKED | project creation refused (403). Steps in `22-preview-setup.md` |
| May Financial separation | BUNDLE READY, REPO NOT CREATED | GitHub 403 on repo creation; `exports/may-finance-partner-portal/` on `feature/tachles-repository-isolation`, commands in `SEPARATION.md`. Legacy code still in TACHLES (not deleted) |
| MONA | DOCUMENTED, UNTOUCHED | `docs/recorded-migrations/mona/` (record only) + `21-mona-report.md` |
| Search Console token | NOT VERIFIABLE here | steps in doc 16/19 |
| Software gate (one commit) | see PROGRESS.md | typecheck, lint, 367 unit, PG16 (RLS, rollback, re-apply), builds, Playwright |

## Owner actions
1. Create the Vercel preview project (doc 19) or give the MCP token project-create permission.
2. Confirm the Search Console property and token (doc 19).
3. Decide about the `mona_private` schema and who "mona" is.
4. Approve: new private repo for the legacy portal code (the only existing repo with that product is `mortgai`, which is FINZO: do not push there), deletion of `legacy/` later, applying migration `20261213120000`.
5. Provide an environment that can reach KSP/AliExpress image hosts for the real-image test.
6. Approve which draft templates become public and supply sources for new ones.
