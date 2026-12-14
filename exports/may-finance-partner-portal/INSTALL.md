# Install and verify
Node 22+.
```sh
npm install
npm test          # domain, commission and an in-memory Postgres (PGlite) authorization flow; no network
npm run typecheck
```
## What is here
- `app/`: sign-in, join, setup, portal UI and API routes (campaign, referrals, referral-visit, portal, setup, website-import).
- `lib/`: domain rules (phone normalisation, commissions, CSV), Supabase client stubs, demo data (synthetic names), brand helpers.
- `supabase/schema.sql`, `campaign.sql`: reviewed schema. Apply only to a **dedicated** new Supabase project.
- `tests/`.
## What is missing (honest list)
- No `app/layout.tsx`, `app/page.tsx`, global CSS, `next.config.ts` or `proxy.ts`: they were part of the shared TACHLES shell and are not copied. Create them before `next build`.
- `lib/supabase/config.ts` is a stub returning `null`: the portal was never connected to a database from the TACHLES repo. Wiring, auth redirect URLs, SMTP and the Supabase project are a separate task (see README.md "Provisioning").
- The Supabase project reference and publishable key that sat in the original `supabase/project.json` were intentionally **not** copied.
