import { timingSafeEqual } from "node:crypto";
import { configured } from "../../../../lib/aliexpress/affiliate";
import { refreshBannerSnapshot } from "../../../../lib/aliexpress/banners";
import { freshCampaignSnapshot } from "../../../../lib/aliexpress/promo-parse";
import { isCatalogJob, runCatalogJobs, storeConfigured } from "../../../../lib/catalog-store/server";
import { syncFitMatches } from "../../../../lib/fit/server";
import { providerFreshness } from "../../../../lib/providers/freshness";
import { catalogHealth } from "../../../../lib/providers/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. No secret = no access. */
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 16) return false;
  const got = Buffer.from(request.headers.get("authorization") ?? "", "utf8");
  const want = Buffer.from("Bearer " + secret, "utf8");
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(request: Request) {
  if (!authorized(request)) return json({ code: "UNAUTHORIZED" }, 401);
  const jobParam = new URL(request.url).searchParams.get("job");
  // Read-only freshness report for provider catalogs (no provider call, no write). The scheduled workflow fails on warn/critical
  // so GitHub notifies the owner. Needs only the database, not the AliExpress credentials.
  if (jobParam === "freshness") {
    if (!storeConfigured()) return json({ code: "STORE_NOT_CONFIGURED" }, 503);
    try {
      const ksp = providerFreshness("ksp", await catalogHealth());
      return json({ checkedAt: new Date().toISOString(), providers: [ksp], worst: ksp.level });
    } catch {
      return json({ code: "FRESHNESS_CHECK_FAILED" }, 503);
    }
  }
  if (!configured()) return json({ code: "ALIEXPRESS_NOT_CONFIGURED" }, 503);
  if (jobParam === "promotions") {
    try {
      const snapshot = await refreshBannerSnapshot();
      return json({ checkedAt: snapshot.checkedAt, campaigns: snapshot.promosFound,
        campaignListsWithProducts: snapshot.campaignProducts.filter((campaign) => campaign.products.length > 0).length,
        errors: snapshot.errors }, freshCampaignSnapshot(snapshot.checkedAt, Date.now()) && (snapshot.promosFound > 0 || !Object.keys(snapshot.errors).length) ? 200 : 503);
    } catch {
      return json({ code: "PROMOTION_SYNC_FAILED" }, 503);
    }
  }
  if (!storeConfigured()) return json({ code: "STORE_NOT_CONFIGURED" }, 503);
  const job = jobParam === null ? "all" : jobParam;
  if (!isCatalogJob(job)) return json({ code: "UNKNOWN_JOB" }, 400);
  try {
    const { discovery, prices, links } = await runCatalogJobs("cron", { deadlineMs: 50_000, job });
    // TACHLES FIT: classify new and changed products and refresh the stored matches (no provider calls).
    const fit = discovery ? await syncFitMatches() : null;
    return json({
      fit,
      job,
      discovery: discovery && { runId: discovery.runId, status: discovery.status, stats: discovery.stats, errorCodes: discovery.errorCodes },
      prices: prices && { runId: prices.runId, status: prices.status, stats: prices.stats, errorCodes: prices.errorCodes },
      links: links && { runId: links.runId, status: links.status, stats: links.stats },
    });
  } catch (e) {
    const code = e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "JOB_FAILED";
    // Another job holds the provider: not an error of this run, nothing was called.
    return json({ code }, code === "RUN_IN_PROGRESS" ? 409 : 500);
  }
}
