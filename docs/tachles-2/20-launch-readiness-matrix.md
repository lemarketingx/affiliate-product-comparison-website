# 20. Launch readiness matrix (2026-12-14)

**Verdict: NOT ready to launch.** Core engines work on fixtures and the gate is green, but items below are open or untested against real data.

| Area | Status | Evidence / gap |
|---|---|---|
| Home hierarchy (message, NL search, 4 actions, examples, projects, models, offers, trust, disclosure) | DONE | `app/page.tsx`, e2e updated to the new experience (reason: the old tests asserted the old order) |
| Search: next steps, lone-result layout, zero-result guidance | DONE (CSS `:has` layout + `SearchAssist`) | viewed at 1440 and 390; no "why this matched" per result yet |
| Design system on all public pages | PARTIAL | home, search, category, product, PROJECT, FIT, CHECK, HOME checked by screenshot. Admin, personal area (`/watchlist`), compare pages: shared CSS only, not redesigned |
| Original visual language (graphics, icons, illustration set) | NOT DONE | calm DS look + Lucide icons; no original illustration system |
| Four engines integrated | PARTIAL | intent router connects entry → engines; context hand-off (budget, model, product) between engines is not complete |
| Project templates | PARTIAL | 14 approved + 3 drafts (garden, gaming, workstation) hidden. Printers, moving, tools, pets, home maintenance, car accessories, robot vacuums: NOT BUILT (need verified rules/quantities; none invented) |
| Commission import | PARTIAL | KSP report import exists (`dp_report_upsert`); AliExpress settlement CSV is session-only. New tested parser/validator `lib/reports/commission-import.ts` (7 tests: mapping, validation, duplicates, cancellations, currency) is **not yet wired to a UI or database**. Excel (.xlsx): NOT DONE. AliExpress/USD persistence needs a migration |
| Real images (KSP/AliExpress) | NOT TESTED | proxy blocks `img.ksp.co.il`, `ae01.alicdn.com`; only fixture/fallback tiles verified |
| Real prices / availability / affiliate links | NOT TESTED | no live provider access in this environment |
| 20 customer scenarios (business view) | NOT RE-RUN | fixture-based report in doc 17 only |
| Vercel Preview | BLOCKED | MCP cannot create projects (403). Owner steps in doc 19 |
| Supabase isolation | VERIFIED | doc 19. Open: `mona_private` schema purpose |
| Repository isolation | BRANCH READY | `feature/tachles-repository-isolation` unmerged; new repo not created (no existing May Financial repo found: only `lemarketingx/mortgai` = FINZO) |
| Search Console token | NOT VERIFIABLE here | owner steps in doc 19 |
| Software gate on this commit | PASS | typecheck, lint 0/0, unit 334/334, build, Playwright 146/146 |
| PG16 migration/RLS check, a11y audit tool, rollback drill | NOT RE-RUN this round | last run on `817feaf`: ALL CHECKS PASSED |
| Admin screenshots | NOT TESTED | needs an admin session |

## Owner actions
1. Create the Vercel preview project (doc 19) or give the MCP token project-create permission.
2. Confirm the Search Console property and token (doc 19).
3. Decide about the `mona_private` schema and who "mona" is.
4. Approve: new private repo for the legacy portal code (the only existing repo with that product is `mortgai`, which is FINZO: do not push there), deletion of `legacy/` later, applying migration `20261213120000`.
5. Provide an environment that can reach KSP/AliExpress image hosts for the real-image test.
6. Approve which draft templates become public and supply sources for new ones.
