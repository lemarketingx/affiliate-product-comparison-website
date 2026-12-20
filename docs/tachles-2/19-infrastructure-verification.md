# 19. Infrastructure verification (2026-12-14, read-only)

Method: Vercel MCP and Supabase MCP, metadata queries only. No secret values read, nothing changed.

## Vercel
| Item | Finding | Status |
|---|---|---|
| Teams | one team: `lemarketingx's projects` | verified |
| Projects | one project: `mortgai` (FINZO) | verified |
| `mortgai` Git repo | `lemarketingx/mortgai` (private), production branch `main`, last deploys from that repo only | verified |
| TACHLES project | **does not exist in this account.** No Vercel project is linked to `lemarketingx/affiliate-product-comparison-website` | verified |
| Domains of `mortgai` | `mortgai-*.vercel.app` (finzo.co.il domains were listed earlier); none belong to TACHLES | verified |
| Env var names of `mortgai` | SUPABASE_*, SMTP_*, RESEND_*, OPENAI_*, MONGODB_*, FINZO_*, ADVISOR_*, ADMIN_*, GA4_*; no `DEALPILOT_*`, `ALIEXPRESS_*`, `CRON_SECRET` | verified (names only) |
| Dependency between the sites | none in code or config (no redirects, rewrites, webhooks, shared env names) | verified |
| Preview for TACHLES | **BLOCKED**: `create_git_project` returned 403 ("no permission to create the project"). The MCP token cannot create projects | blocked |

### Owner action to get a private Preview (free, Hobby)
1. vercel.com/new → Import `lemarketingx/affiliate-product-comparison-website` (Vercel GitHub app must have access to that repo).
2. Project name `tachles-preview`. Framework Next.js. **Do not add any env var** (so there is no database and no provider call).
3. Settings → Deployment Protection → Vercel Authentication = **All deployments**.
4. Settings → Git → Production Branch = `feature/tachles-2-discovery-mvp` (so the stable URL shows this work) or leave `main` and open the branch preview URL.
5. Do not attach any domain. Previews already send `X-Robots-Tag: noindex`; `/robots.txt` of the app disallows legacy paths.
Expected content: layout, copy and flows; catalog areas show honest empty states because no provider data is connected.
To see data, set `DEALPILOT_SUPABASE_URL` + `DEALPILOT_SUPABASE_SERVICE_ROLE_KEY` of a **separate** Supabase project (a new Supabase project is a paid/limited resource: needs your approval) — never the production one.

## Supabase
Projects in the org: `mortgai` (FINZO, `zbrubecqcewrlujusxct`), `kesher-mortgage-partners` (INACTIVE), `dealpilot` (`kjkkuhqebtyfohhvwnfs`, TACHLES).
TACHLES reads only `DEALPILOT_SUPABASE_URL` / `DEALPILOT_SUPABASE_SERVICE_ROLE_KEY` (source assertion in `tests/isolation.test.mjs` on the isolation branch).

`dealpilot` database (project `kjkkuhqebtyfohhvwnfs`):
- 0 non-`dp_*` tables in `public`; 0 tables without RLS; 0 storage buckets; 0 auth users; 0 edge functions; no pg_cron / pg_net.
- Schemas outside the standard ones: `supabase_migrations`, `pgbouncer` and **`mona_private`**.
- **`mona_private` (new finding):** two `SECURITY DEFINER` functions, `dealpilot_click_summary()` and `dealpilot_click_trends_summary()`, created by migrations `mona_private_aggregate_reader_dealpilot`, `mona_dealpilot_click_trends_private`, `exclude_test_clicks_from_mona_aggregates`. They return aggregate click summaries for an external reader ("mona"). `anon`, `authenticated` and `public` have no schema usage and no EXECUTE. No FINZO / mortgage / portal object exists.
  - Risk: low (aggregates only, not callable by public roles). Open question for the owner: which system is "mona" and which role/credential reads these functions? Those migrations are **not in this repo's `supabase/migrations`** (applied outside the repo): record them or drop them with approval.
- The specs/events migration `20261213120000` is still not applied to production (needs approval).

## Search Console
`app/layout.tsx` carries a Google verification meta token. From here it cannot be checked against Search Console (no access, network blocked). Do not reuse a FINZO token.
Steps for the owner:
1. search.google.com/search-console → Add property → **Domain** property for the real TACHLES domain (the domain is not defined in this repo yet).
2. Google shows a `TXT` record (`google-site-verification=...`) — copy it from Google, add it at the DNS provider, press Verify. Never invent the value.
3. Or choose URL-prefix property and the HTML-tag method: copy Google's meta tag content to `verification.google` in `app/layout.tsx`.
4. Confirm the token currently in the layout appears under Settings → Ownership verification of the TACHLES property only. If it belongs to another property, replace it.
5. Submit `/sitemap.xml` after the production domain exists.
