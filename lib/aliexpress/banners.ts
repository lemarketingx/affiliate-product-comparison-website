import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { after } from "next/server";
import { AffiliateError, callAffiliateMethod, configured } from "./affiliate";
import {
  canonicalSource,
  campaignPurchaseLink,
  campaignSourceLink,
  campaignWindow,
  checkGeneratedLink,
  classifyRedirect,
  freshCampaignSnapshot,
  listedCampaignProduct,
  maskLink,
  safeProviderMessage,
  type GeneratedLinks,
  parseFeaturedPromos,
  parseGeneratedLinks,
  parsePromoProducts,
  isTrackingIdRejection,
  timing,
  unwrapResult,
  type BannerTiming,
  type CampaignProducts,
  type RedirectHop,
  type RedirectResult,
} from "./promo-parse";
import { PORTAL_BANNERS, maskTrackingId, validPortalBanner } from "./banner-config";

export type BannerSource = "portals" | "featuredpromo" | "category";
export type BannerStatus = "published" | "blocked" | "expired" | "upcoming" | "fallback";
export type Banner = {
  id: string;
  source: BannerSource;
  title: string;
  description: string | null;
  image: string | null;
  imageFit: "contain" | "cover";
  startsAt: string | null;
  endsAt: string | null;
  timing: BannerTiming;
  status: BannerStatus;
  reason: string | null;
  sourceUrl: string | null;
  link: string | null; // generated affiliate link (or internal path for category fallbacks)
  trackingSource?: "configured" | "default" | "provider"; // provider link attribution requires Portals verification
  /** Source exactly as the provider returned it, before canonicalisation (admin diagnostics). */
  originalSource?: string | null;
  productCount: number | null;
};
export type CampaignRecord = { name: string; description: string | null; startsAt: string | null; endsAt: string | null; productCount: number | null; timing: BannerTiming };
export type BannerSnapshot = {
  campaigns: CampaignRecord[];
  campaignProducts: CampaignProducts[];
  checkedAt: string;
  apiConfigured: boolean;
  trackingConfigured: boolean;
  trackingIdMasked: string | null;
  promosFound: number;
  promoFieldsSeen: string[];
  errors: Record<string, number>;
  /** Provider messages with URLs, tracking id and keys removed. */
  errorDetails: { code: string; message: string | null }[];
  banners: Banner[];
};

const NS = process.env.DEALPILOT_CACHE_NAMESPACE ?? "default";
const GUARD = { key: "aliexpress-banners", limit: 30, periodMs: 3600000 };
const MAX_PROMOS = 6;

function trackingId(): string | null {
  const t = process.env.ALIEXPRESS_TRACKING_ID?.trim();
  return t && /^[\w-]{1,64}$/.test(t) ? t : null;
}
const codeOf = (e: unknown) => (e instanceof AffiliateError ? e.code : "UNKNOWN");
const secrets = () => [trackingId(), process.env.ALIEXPRESS_APP_KEY?.trim(), process.env.ALIEXPRESS_APP_SECRET?.trim()];

type GenResult = { ok: true; gen: GeneratedLinks } | { ok: false; code: string; message: string | null };
/** One link.generate call. Only documented parameter names are sent. */
async function generateLink(source: string, tid: string | null, extra: Record<string, string>): Promise<GenResult> {
  const params: Record<string, string> = { ...extra, source_values: source };
  if (tid) params.tracking_id = tid;
  try {
    const got = unwrapResult(await callAffiliateMethod("aliexpress.affiliate.link.generate", params, GUARD), "aliexpress.affiliate.link.generate");
    if (!got.ok) return { ok: false, code: got.code, message: got.message ?? null };
    return { ok: true, gen: parseGeneratedLinks(got.result) };
  } catch (e) {
    return { ok: false, code: codeOf(e), message: null };
  }
}

export type ProbeVariant = {
  name: string;
  changed: string;
  params: Record<string, string>;
  code: string | null;
  message: string | null;
  linkReturned: string | null; // masked
  trackingEchoed: "same" | "different" | "missing" | null;
  ok: boolean;
};
/**
 * Admin diagnostic: one link.generate call per variant, changing one thing at
 * a time against a known-good baseline. Values are described, never echoed:
 * no keys, no tracking id, no full generated links.
 */
export async function probeLinkGenerate(rawSource: string): Promise<{ source: string; variants: ProbeVariant[] }> {
  const tid = trackingId();
  const canonical = canonicalSource(rawSource);
  const describe = (p: Record<string, string>) =>
    Object.fromEntries(Object.entries(p).map(([k, v]) => [k,
      k === "tracking_id" ? `מוגדר (${v.length} תווים)` :
      k === "source_values" ? (v === canonical ? "כתובת מוצר קנונית" : "כתובת כפי שהתקבלה מה־API") + " · " + maskLink(v) :
      v]));
  const plan: { name: string; changed: string; source: string; tid: string | null; extra: Record<string, string> }[] = [];
  if (canonical) {
    plan.push({ name: "A", changed: "בסיס: כתובת קנונית + tracking_id + promotion_link_type=0", source: canonical, tid, extra: { promotion_link_type: "0" } });
    plan.push({ name: "B", changed: "בלי promotion_link_type", source: canonical, tid, extra: {} });
    plan.push({ name: "C", changed: "promotion_link_type=2", source: canonical, tid, extra: { promotion_link_type: "2" } });
    plan.push({ name: "D", changed: "בלי tracking_id (לבדיקה בלבד, לא לפרסום)", source: canonical, tid: null, extra: { promotion_link_type: "0" } });
  }
  if (rawSource !== canonical)
    plan.push({ name: "E", changed: "הכתובת המקורית כפי שהתקבלה (לא קנונית)", source: rawSource, tid, extra: { promotion_link_type: "0" } });
  const variants: ProbeVariant[] = [];
  for (const v of plan) {
    const r = await generateLink(v.source, v.tid, v.extra);
    const params = describe({ ...v.extra, source_values: v.source, ...(v.tid ? { tracking_id: v.tid } : {}) });
    if (!r.ok) {
      variants.push({ name: v.name, changed: v.changed, params, code: r.code, message: safeProviderMessage(r.message, secrets()), linkReturned: null, trackingEchoed: null, ok: false });
      continue;
    }
    const row = r.gen.links.find((l) => l.source === v.source) ?? r.gen.links[0];
    const echoed = !r.gen.trackingId ? "missing" : tid && r.gen.trackingId === tid ? "same" : "different";
    variants.push({
      name: v.name, changed: v.changed, params, code: "200", message: null,
      linkReturned: maskLink(row?.link ?? null), trackingEchoed: echoed,
      ok: Boolean(tid && v.tid && checkGeneratedLink(r.gen, v.source, tid).ok),
    });
  }
  return { source: maskLink(canonical ?? rawSource) ?? "", variants };
}

async function build(): Promise<BannerSnapshot> {
  const now = Date.now();
  const tid = trackingId();
  const errors: Record<string, number> = {};
  const errorDetails: { code: string; message: string | null }[] = [];
  const fail = (code: string, message?: string | null) => {
    errors[code] = (errors[code] ?? 0) + 1;
    const safe = safeProviderMessage(message, secrets());
    if (!errorDetails.some((d) => d.code === code && d.message === safe) && errorDetails.length < 10)
      errorDetails.push({ code, message: safe });
  };
  const banners: Banner[] = [];
  let promosFound = 0;
  let campaigns: CampaignRecord[] = [];
  const campaignProducts: CampaignProducts[] = [];
  let promoFieldsSeen: string[] = [];

  // 1. Owner-imported official Portals creatives.
  for (const b of PORTAL_BANNERS) {
    const invalid = validPortalBanner(b);
    const t = timing(b.startsAt, b.endsAt, now);
    banners.push({
      id: "p-" + b.id, source: "portals", title: b.title, description: null, image: b.imagePath, imageFit: "contain",
      startsAt: b.startsAt, endsAt: b.endsAt, timing: t,
      status: invalid ? "blocked" : t === "active" ? "blocked" : t, reason: invalid, sourceUrl: invalid ? null : b.landingUrl,
      link: null, productCount: null,
    });
  }

  // 2. Featured promotions from the Affiliate API (names/dates only; no banner images exist in the API).
  if (configured()) {
    try {
      const got = unwrapResult(await callAffiliateMethod("aliexpress.affiliate.featuredpromo.get", {}, GUARD), "aliexpress.affiliate.featuredpromo.get");
      if (!got.ok) fail(got.code, got.message);
      else {
        const { promos, fieldsSeen } = parseFeaturedPromos(got.result);
        promosFound = promos.length;
        promoFieldsSeen = fieldsSeen;
        // Keep the complete provider list for a campaign calendar; dates are not invented.
        campaigns = promos.map((p) => ({ ...p, timing: timing(p.startsAt, p.endsAt, now) }));
        // Campaigns can arrive in arbitrary order. Prioritise dated, active campaigns,
        // then named sale events; do not spend API quota on expired campaigns.
        const candidatePromos = campaigns.filter((p) => p.timing === "active")
          .sort((a, b) => {
            const priority = (p: CampaignRecord) =>
              (p.startsAt && p.endsAt ? 4 : 0) +
              (/best.?sell|top.?sell|hot.?product|choice/i.test(p.name) ? 2 : 0);
            return priority(b) - priority(a);
          }).slice(0, MAX_PROMOS);
        const active: { banner: Banner; campaign: CampaignProducts }[] = [];
        for (const [i, p] of candidatePromos.entries()) {
          const t = timing(p.startsAt, p.endsAt, now);
          const banner: Banner = {
            id: "f-" + i + "-" + p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40),
            source: "featuredpromo", title: p.name, description: p.description, image: null, imageFit: "cover",
            startsAt: p.startsAt, endsAt: p.endsAt, timing: t, status: t === "active" ? "blocked" : t,
            reason: null, sourceUrl: null, link: null, productCount: p.productCount,
          };
          banners.push(banner);
          const campaign: CampaignProducts = { ...p, products: [] };
          campaignProducts.push(campaign);
          active.push({ banner, campaign });
        }
        // Scan the first campaign page for items returned for delivery country IL.
        await Promise.all(active.map(async ({ banner, campaign }) => {
          try {
            const prods = unwrapResult(
              await callAffiliateMethod("aliexpress.affiliate.featuredpromo.products.get", {
                promotion_name: campaign.name, page_no: "1", page_size: "50",
                target_currency: "USD", target_language: "HE", country: "IL",
              }, GUARD),
              "aliexpress.affiliate.featuredpromo.products.get",
            );
            if (!prods.ok) { fail(prods.code, prods.message); banner.reason = "לא התקבלו מוצרי הקמפיין: " + prods.code; return; }
            const products = parsePromoProducts(prods.result).filter(listedCampaignProduct);
            campaign.products = products;
            if (campaignWindow(campaign, now) !== "active") { banner.reason = "הספק לא דיווח על תקופת מבצע מלאה"; return; }
            const top = products[0];
            if (!top?.productUrl) { banner.reason = "לקמפיין לא הוחזר מוצר עם קישור תקין"; return; }
            banner.image = top.image;
            banner.sourceUrl = top.productUrl;
            // The featured-promo product API itself can return an affiliate
            // promotion_link. Use it directly when it is a validated https link
            // to AliExpress, avoiding the failing link.generate endpoint.
            if (top.promotionLink) {
              banner.link = top.promotionLink;
              banner.trackingSource = "provider";
              banner.status = "published";
            }
          } catch (e) {
            fail(codeOf(e));
            banner.reason = "שגיאה בשליפת מוצרי הקמפיין: " + codeOf(e);
          }
        }));
      }
    } catch (e) {
      fail(codeOf(e));
    }
  }

  // 3. One affiliate link per banner via link.generate with the server's tracking id.
  // One call per source, so a single rejected URL cannot fail the others, and
  // sources are canonicalised (no locale subdomain, query or tracking params).
  const pending = banners.filter((b) => b.timing === "active" && b.sourceUrl && !b.reason && !b.link);
  if (!tid) pending.forEach((b) => (b.reason = "ALIEXPRESS_TRACKING_ID לא מוגדר בשרת"));
  else if (!configured()) pending.forEach((b) => (b.reason = "חיבור ה־API אינו מוגדר"));
  else {
    for (const b of pending) {
      const canonical = canonicalSource(b.sourceUrl!);
      b.originalSource = b.sourceUrl;
      if (!canonical) b.reason = "כתובת המקור אינה כתובת AliExpress תקינה";
      else b.sourceUrl = canonical;
    }
    const ready = pending.filter((b) => !b.reason);
    // AliExpress can reject an obsolete/unregistered configured tracking id.
    // "default" is tried ONLY if the provider explicitly rejects tracking_id;
    // it is never silently trusted: its echoed ID and generated link must match.
    let verifiedDefault = false;
    for (let i = 0; i < ready.length; i += 3) {
      await Promise.all(ready.slice(i, i + 3).map(async (b) => {
        let usedId = verifiedDefault ? "default" : tid;
        let r = await generateLink(b.sourceUrl!, usedId, { promotion_link_type: "0" });
        if (!r.ok && usedId !== "default" && isTrackingIdRejection(r.code, r.message)) {
          fail("CONFIGURED_TRACKING_ID_REJECTED", "TrackingId input parameter error");
          const fallback = await generateLink(b.sourceUrl!, "default", { promotion_link_type: "0" });
          if (fallback.ok && checkGeneratedLink(fallback.gen, b.sourceUrl!, "default").ok) {
            r = fallback;
            usedId = "default";
            verifiedDefault = true;
          } else {
            // Never publish an unverified URL, even when default returns a link.
            if (!fallback.ok) fail(fallback.code, fallback.message);
            b.reason = "מזהה המעקב שהוגדר נדחה. יש לבחור Tracking ID פעיל מתוך AliExpress Portals > Account > Tracking ID";
            return;
          }
        }
        if (!r.ok) {
          fail(r.code, r.message);
          b.reason = (r.code.includes("PERMISSION") ? "אין הרשאה ליצירת קישורים: " : "יצירת הקישור נכשלה: ") + r.code;
          return;
        }
        const check = checkGeneratedLink(r.gen, b.sourceUrl!, usedId);
        if (!check.ok) { b.reason = check.reason; return; }
        b.link = r.gen.links.find((l) => l.source === b.sourceUrl)!.link;
        b.trackingSource = usedId === tid ? "configured" : "default";
        b.status = "published";
      }));
    }
  }
  for (const b of banners) if (b.status === "blocked" && !b.reason) b.reason = "לא נוצר קישור שותפים";

  // Some regional lists contain product URLs and prices without a promotion link.
  // Generate a bounded batch, leaning on direct product links when the API cannot attribute them.
  const products = campaignProducts.flatMap((campaign) => campaign.products);
  const missingLinks = [...new Set(campaignProducts.flatMap((campaign) => campaign.products
    .filter((product) => campaignSourceLink(product) && !campaignPurchaseLink(product))
    .slice(0, 4).map((product) => `https://www.aliexpress.com/item/${product.id}.html`)))].slice(0, 20);
  if (missingLinks.length) {
    let usedId = tid ?? "default";
    let result = await generateLink(missingLinks.join(","), usedId, { promotion_link_type: "0" });
    if (!result.ok && usedId !== "default" && isTrackingIdRejection(result.code, result.message)) {
      usedId = "default";
      result = await generateLink(missingLinks.join(","), usedId, { promotion_link_type: "0" });
    }
    if (result.ok) {
      const { gen } = result;
      for (const product of products) {
        if (campaignPurchaseLink(product)) continue;
        const source = `https://www.aliexpress.com/item/${product.id}.html`;
        if (!missingLinks.includes(source) || !checkGeneratedLink(gen, source, usedId).ok) continue;
        product.promotionLink = gen.links.find((link) => link.source === source)?.link ?? null;
      }
    } else fail(result.code, result.message);
  }

  if (process.env.VERCEL_ENV === "preview") console.info("dealpilot-promotions-sync", JSON.stringify({
    campaigns: promosFound,
    datedActive: campaignProducts.filter((promo) => campaignWindow(promo, now) === "active").length,
    listsWithProducts: campaignProducts.filter((promo) => promo.products.length > 0).length,
    distinctProducts: new Set(campaignProducts.flatMap((promo) => promo.products.map((product) => product.id))).size,
    purchasableProducts: new Set(products.filter(campaignSourceLink).map((product) => product.id)).size,
    productsWithAffiliateLinks: new Set(products.filter(campaignPurchaseLink).map((product) => product.id)).size,
    fields: promoFieldsSeen,
    errors,
  }));

  return {
    checkedAt: new Date(now).toISOString(),
    apiConfigured: configured(),
    trackingConfigured: Boolean(tid),
    trackingIdMasked: maskTrackingId(tid),
    promosFound,
    campaigns,
    campaignProducts,
    promoFieldsSeen,
    errors,
    errorDetails,
    banners,
  };
}

// Route bundles can minify the function body differently. Binding it keeps the
// serialized callback identifier stable so the cron warms the storefront cache.
export const BANNER_TAG = "dealpilot-banners";
const cached = unstable_cache(build.bind(null), ["dealpilot-banners-v8-provider-links", NS], { revalidate: 3600, tags: [BANNER_TAG] });
let inflight: Promise<BannerSnapshot> | null = null;
export async function getBannerSnapshot(): Promise<BannerSnapshot> {
  inflight ??= cached().finally(() => { inflight = null; });
  return inflight;
}

/** Scheduled refresh (cron only). The cache serves a stale snapshot while it rebuilds in the background, so a
 *  run after a quiet night got a snapshot older than the storefront accepts (503, campaigns hidden). When the
 *  cached snapshot is too old, expire it and wait for one fresh build (same paced, budgeted calls). */
export async function refreshBannerSnapshot(): Promise<BannerSnapshot> {
  const snap = await getBannerSnapshot();
  // The clock is read after the (possibly just built) snapshot arrives, so a new one is never "from the future".
  if (freshCampaignSnapshot(snap.checkedAt, Date.now())) return snap;
  revalidateTag(BANNER_TAG, { expire: 0 });
  return cached();
}

type OfficialBanner = Pick<Banner, "id" | "title" | "image" | "endsAt">;
export type PublicPromotions = { campaigns: CampaignProducts[]; checkedAt: string | null; officialBanners: OfficialBanner[] };
const empty: PublicPromotions = { campaigns: [], checkedAt: null, officialBanners: [] };

/** Resolve fresh provider lists without blocking storefront rendering on a cold cache. */
export async function getPublicPromotions(waitMs = 650): Promise<PublicPromotions> {
  try {
    // Never hold the homepage for a cold banner build; finish it after the response.
    const pending = getBannerSnapshot();
    const snap = await Promise.race([pending, new Promise<null>((r) => setTimeout(() => r(null), waitMs))]);
    if (!snap) {
      try {
        after(() => pending.then(() => undefined, () => undefined));
      } catch {}
      return empty;
    }
    const now = Date.now();
    if (!freshCampaignSnapshot(snap.checkedAt, now)) return empty;
    const officialBanners = snap.banners.filter((banner) => banner.source === "portals" && banner.status === "published"
      && banner.link && campaignWindow(banner, now) === "active").map(({ id, title, image, endsAt }) => ({ id, title, image, endsAt }));
    return { campaigns: snap.campaignProducts, checkedAt: snap.checkedAt, officialBanners };
  } catch {
    return empty;
  }
}

export async function findPublishedBanner(id: string, now = Date.now()): Promise<Banner | null> {
  const snap = await getBannerSnapshot();
  return snap.banners.find((b) => b.id === id && b.status === "published" && b.link && timing(b.startsAt, b.endsAt, now) === "active") ?? null;
}

// Redirect verification (admin-triggered). Follows the chain manually and never
// leaves AliExpress domains. Results are kept in memory for this process only.
// Shared via globalThis: route handlers and pages can be separate module instances.
const g = globalThis as typeof globalThis & { __dealpilotRedirectChecks?: Map<string, RedirectResult & { checkedAt: string }> };
export const redirectChecks: Map<string, RedirectResult & { checkedAt: string }> = (g.__dealpilotRedirectChecks ??= new Map());
export async function verifyRedirect(link: string): Promise<RedirectResult> {
  const hops: RedirectHop[] = [];
  let url = link;
  try {
    for (let i = 0; i < 6; i++) {
      const u = new URL(url);
      if (u.protocol !== "https:") return classifyRedirect(hops, "הפניה לכתובת לא מאובטחת");
      const res = await fetch(url, { method: "GET", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (DealPilot link check)" } });
      hops.push({ status: res.status, host: u.hostname.toLowerCase() });
      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) {
        url = new URL(loc, url).href;
        const host = new URL(url).hostname.toLowerCase();
        if (!["aliexpress.com", "aliexpress.us", "aliexpress.ru"].some((d) => host === d || host.endsWith("." + d))) {
          hops.push({ status: 0, host });
          return classifyRedirect(hops);
        }
        continue;
      }
      return classifyRedirect(hops);
    }
    return classifyRedirect(hops, "יותר מדי הפניות");
  } catch {
    return classifyRedirect(hops, "הבדיקה נכשלה (רשת או זמן קצוב)");
  }
}
