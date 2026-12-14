# 22. Preview (demo): exact owner steps

**Status:** the code is ready (demo mode, tested locally). The Vercel project itself could not be created from this session (Vercel MCP: 403 on create; `api.vercel.com` blocked; no CLI). Creating it takes about 3 minutes in the dashboard and costs nothing (Hobby).

## What demo mode does (`DEALPILOT_DEMO_MODE=1`)
- Visible banner on every page: "סביבת הדגמה … נתוני הדגמה סינתטיים".
- `noindex, nofollow` in meta, `X-Robots-Tag` header (set at build time), `/robots.txt` = `Disallow: /`, no Search Console token.
- Data comes from the in-repo synthetic fixtures (pglite + fixture provider), not from the production DB and not from AliExpress/KSP. No price shown is real.

## Steps (https://vercel.com/new)
1. Import Git repository `lemarketingx/affiliate-product-comparison-website`. Project name: `tachles-preview`. Framework: Next.js. Root directory: `./`. Install: `npm ci`. Build: `npm run build`.
2. **Do not** make `feature/tachles-2-discovery-mvp` the Production Branch (leave `main`; it will not be deployed because Ignored Build Step below). Settings → Git → Ignored Build Step: `[ "$VERCEL_GIT_COMMIT_REF" = "main" ] && exit 0 || exit 1` is optional; the safest is Settings → Git → disable Production deployments for `main` until approved.
3. Settings → Deployment Protection → Vercel Authentication: **All Deployments**. No domain attached.
4. Settings → Environment Variables (Preview and Production scope of this project only). Names and values (all fixture-only, no secret):
   - `DEALPILOT_DEMO_MODE=1`
   - `NODE_OPTIONS=--import ./tests/fixtures/provider.mjs --import ./tests/fixtures/store.mjs`
   - `DEALPILOT_FIXTURE_SET=catalog`
   - `DEALPILOT_SUPABASE_URL=https://fixture-only.supabase.co`
   - `DEALPILOT_SUPABASE_SERVICE_ROLE_KEY=fixture-only-never-real`
   - `ALIEXPRESS_APP_KEY=fixture-only-never-real`, `ALIEXPRESS_APP_SECRET=fixture-only-never-real`, `ALIEXPRESS_TRACKING_ID=dealpilot-qa`
   - `DEALPILOT_FX_DISABLED=true`
   - `CRON_SECRET` : any random string (only so cron routes fail closed; no crons are configured for Preview use)
   - Never add real Supabase keys, GitHub OAuth secrets or the `mortgai` variables here.
5. Deploy branch `feature/tachles-2-discovery-mvp`; open the preview URL (login via Vercel).

## Known risks (not verified on Vercel)
- pglite runs inside the serverless instance: each instance has its own state, so admin writes and click counts are not shared and reset on cold start. Fine for a demo, wrong for measurement.
- `NODE_OPTIONS --import` of `.mjs` fixtures on Vercel's runtime is untested; if the build or first request fails, send me the build log.
- Vercel `vercel.json` crons may be created for the project; remove them in the preview project (Settings → Cron Jobs → disable).
- Admin needs GitHub OAuth; it will not work in the demo (no secrets). Admin screens remain NOT TESTED there.
