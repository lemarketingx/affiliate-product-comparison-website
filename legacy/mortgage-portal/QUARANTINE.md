# Quarantined: mortgage referral portal ("Kesher" / מאי פיננסים)

This code is **not part of TACHLES / DealPilot**. It was inherited when the repository started as a fork of a mortgage-partner
referral portal. It was moved here (history preserved via `git mv`) on branch `feature/tachles-repository-isolation`.

- Not built, not routed, not type-checked, not linted by the live app (`tsconfig.json` and `eslint.config.mjs` exclude `legacy/`).
- Not connected to any database: the live app has no Supabase auth client; `lib/supabase/config.ts` here always returned `null`.
- Run its own tests (they use an in-memory Postgres, no network): `npm i --no-save zod @supabase/ssr && npm run test:legacy`.
- Intended end state: exported to its own repository **after the owner approves**, then this folder is deleted from this repo.
- Do not import from this folder in live code. `tests/isolation.test.mjs` fails if that happens.
