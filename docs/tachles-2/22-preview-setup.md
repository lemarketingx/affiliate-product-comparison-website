# 22. Preview: two modes, exact owner steps

**Status (2026-12-14):** both modes are implemented and tested locally. The Vercel project itself could not be created from the session (MCP 403 on create; `api.vercel.com` blocked; no CLI). Vercel-runtime behaviour is therefore **NOT TESTED on Vercel** (see Risks). Dashboard creation takes ~3 minutes and costs nothing (Hobby).

## Mode 1: DEMO PREVIEW (`DEALPILOT_DEMO_MODE=1`)
For design, navigation, usability, customer flows, PROJECT / FIT / CHECK / HOME.
- **Data layer:** in-process Postgres (pglite) built from this repo's own migrations and filled with synthetic rows (`lib/demo/seed.ts`). Every product title starts with "הדגמה ·"; images are inert placeholders (`/demo/*.svg`, "תמונת הדגמה"); links are `example.invalid`.
- **Zero external services:** needs no Supabase, no OAuth, no secrets, no provider keys, nothing paid. `instrumentation.ts` refuses every outbound request (503 `DEMO_NO_NETWORK`).
- **Safety (enforced in `proxy.ts`, tested in `tests/e2e/demo-preview.spec.ts`):** banner on every page; `noindex` meta + `X-Robots-Tag`; `robots.txt` = `Disallow: /`; no Search Console token; `/admin`, `/api/admin`, `/api/dealpilot`, `/api/cron` → 404; every non-GET request → 202 `{recorded:false}`; every `/go/*` purchase route returns a demo page instead of redirecting.
- **Not shown as real:** no purchase, commission or fit is real. FIT matches are computed by the real deterministic matcher over synthetic titles: they demonstrate the flow, not compatibility.
- **State:** ephemeral per serverless instance (resets on cold start). Fine for review; not for measurement.
- **Build:** `npm run build:demo` (output `.next-demo`, used by e2e on port 3106). On Vercel the normal `npm run build` with the env var set is enough.

## Mode 2: CATALOG PREVIEW (`DEALPILOT_PREVIEW_MODE=catalog`)
For a future commercial check with the real catalog. **Do not point it at production before a permission review and owner approval.**
- Reads through the normal `dp_*` functions, but `lib/catalog-store/server.ts` refuses every function outside `READ_ONLY_RPCS` (`PREVIEW_READ_ONLY`); clicks and views are not recorded; same `proxy.ts` protections as demo (no admin, no cron, no writes, noindex); banner "תצוגת קטלוג לבדיקה".
- Needs: `DEALPILOT_SUPABASE_URL` + a **read-only** database role/key created for this purpose. The current service-role key bypasses RLS and could write if the guard were bypassed: the right setup is a dedicated read-only Postgres role (not created; needs approval). Until then do not connect this mode to the real project.
- Affiliate `/go` redirects still work in this mode (real merchant links, not counted). Acceptable only for the owner's own checks.
- Status: guard and tests done (`tests/preview-mode.test.mjs`); never run against a real database.

## Vercel steps (https://vercel.com/new)
1. Import `lemarketingx/affiliate-product-comparison-website`. Name `tachles-preview`. Framework Next.js. Root `./`. Install `npm ci`. Build `npm run build`. Node 22+.
2. Do not make `feature/tachles-2-discovery-mvp` the Production Branch. Settings → Git: disable production deployments for `main` until approved. Settings → Cron Jobs: disable.
3. Settings → Deployment Protection → Vercel Authentication: **All Deployments**. No domain.
4. Environment variables (Preview and Production scope of this project only), **DEMO**: `DEALPILOT_DEMO_MODE=1`. Nothing else is required. Never add real Supabase keys, GitHub OAuth secrets, AliExpress keys or the `mortgai` variables.
5. Deploy the branch; open the URL (Vercel login required).

## Risks (not verified on Vercel)
- pglite runtime on Vercel: the build output traces `pglite.wasm`, `pglite.data` and the migration files (checked in the `.nft.json`), so it should run; first request builds the database (about 3-4 s locally). If it fails, send the function log.
- Memory: pglite ~ 100–200 MB per instance; Hobby limit is 2 GB (fine).
- `next.config.ts` sets `serverExternalPackages: ["@electric-sql/pglite"]` and `outputFileTracingIncludes` for the migrations; these apply to every build and are harmless without the flag.
- If demo mode proves unstable on Vercel, a static fallback (read-only JSON snapshot) is the next step; it is not built.

## Alternative that needs no Git import (Vercel CLI, preview only)
Use when the Vercel import screen insists on `main`. Nothing is merged, nothing goes to production, no production database, no cost beyond the free plan. It deploys a copy of the branch's files, so the Git integration and the repo's default branch are not involved.

```bash
npm i -g vercel && vercel login
git clone --branch feature/tachles-2-discovery-mvp --single-branch https://github.com/lemarketingx/affiliate-product-comparison-website.git src
mkdir tachles-preview && git -C src archive HEAD | tar -x -C tachles-preview && cd tachles-preview
node -e "const f='vercel.json',j=JSON.parse(require('fs').readFileSync(f));delete j.crons;require('fs').writeFileSync(f,JSON.stringify(j,null,2))"
vercel link --yes --project tachles-preview
vercel deploy --build-env DEALPILOT_DEMO_MODE=1 --env DEALPILOT_DEMO_MODE=1
```
`vercel deploy` without `--prod` is always a Preview. The copy has no `.git`, so `vercel link` cannot connect a repository. Crons are removed from the copy only. Leave Deployment Protection on (default): only your Vercel account can open the URL. Checked locally: the demo build starts and serves `/`, `/search`, `/fit`, `/check`, `/home`, `/start`, `/project/*` with only `DEALPILOT_DEMO_MODE=1` set (admin answers 404). NOT checked: pglite on Vercel serverless; if a page returns 500, read the function log (Vercel > Deployment > Logs) and report it.
