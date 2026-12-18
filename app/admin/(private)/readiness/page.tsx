import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { getCatalog } from "../../../../lib/aliexpress/catalog";
import { linkSummary, storeConfigured } from "../../../../lib/catalog-store/server";
import { PRODUCT_TYPES } from "../../../../lib/preflight";
import { visibility } from "../../../../lib/preflight/approvals";
import { linesFromPlan, offerMap, type Listing } from "../../../../lib/tachles/project";
import { templateReadiness } from "../../../../lib/tachles/readiness";
import { nowMs } from "../../../../lib/tachles/clock";
import { projectStats, specStats } from "../../../../lib/tachles/server";
import { getFitAdminData } from "../../../../lib/fit/server";
import { buildReadiness, show } from "../../../../lib/tachles/commercial-readiness";

export const dynamic = "force-dynamic";

export default async function ReadinessPage() {
  await requireAdmin();
  const ready = storeConfigured();
  const [catalog, link, specs, stats, fit] = await Promise.all([
    getCatalog(),
    ready ? linkSummary().catch(() => null) : Promise.resolve(null),
    specStats(), projectStats(30),
    ready ? getFitAdminData().catch(() => null) : Promise.resolve(null),
  ]);
  const listings: Listing[] = catalog.items.map((i) => ({ id: i.id, title: i.title, price: i.price, currency: i.currency, affiliateUrl: i.affiliateUrl, priceObservedAt: i.priceObservedAt ?? null } as Listing));
  const now = nowMs();
  const levels = { full: 0, partial: 0, planning: 0, none: 0 };
  for (const t of PRODUCT_TYPES) {
    const lines = linesFromPlan(t, {}, offerMap(t, listings, PRODUCT_TYPES));
    const lvl = templateReadiness(t.id, lines, now, visibility("type:" + t.id).status === "approved").level;
    if (lvl === "FULLY_SHOPPABLE") levels.full++; else if (lvl === "PARTIALLY_SHOPPABLE") levels.partial++; else if (lvl === "PLANNING_READY") levels.planning++; else levels.none++;
  }
  const sum = (event: string) => (stats.available ? stats.data.filter((r) => r.event === event).reduce((n, r) => n + Number(r.n), 0) : null);
  const specTotals = specs.available ? specs.data.reduce<Record<string, number>>((m, s) => ((m[s.status] = (m[s.status] ?? 0) + Number(s.n)), m), {}) : null;
  const fitCounts = fit ? fit.listings.reduce((c, l) => { for (const m of l.matches) c[m.level]++; return c; }, { verified: 0, possible: 0 }) : null;
  const metrics = buildReadiness({
    items: catalog.available ? catalog.items : null, link, specs: specTotals, fit: fitCounts, baskets: levels,
    events: stats.available ? { search: sum("search"), noResults: sum("no_results"), noSolution: sum("no_solution") } : null,
  });
  return (
    <>
      <h1>מוכנות מסחרית</h1>
      <p className="dp-muted">מה מהקטלוג באמת ניתן לקנות היום. נתון שלא נמדד מוצג כ״לא ידוע״ ולא כאפס. אין כאן הכנסה ואין הערכת הכנסה.</p>
      {!ready && <p className="dp-notice" role="status">אין חיבור למסד נתונים בסביבה הזו: חלק מהמדדים יוצגו כלא ידועים.</p>}
      <div className="dp-table-wrap"><table className="dp-table" data-testid="readiness-table">
        <thead><tr><th>מדד</th><th>ערך</th><th>איך נמדד</th></tr></thead>
        <tbody>{metrics.map((m) => (
          <tr key={m.key}><th scope="row">{m.label}</th><td data-key={m.key} className={m.value === null ? "dp-muted" : undefined}>{show(m.value, m.of)}</td><td className="dp-muted">{m.note}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
