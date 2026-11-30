import { getCatalog } from "../../lib/aliexpress/catalog";
import { missionChoices } from "../../lib/preflight/catalog-matches";
import { planOffer } from "../_preflight/plan-offer-data";
import { PublicShell } from "../public-shell";
import { visibleTypes } from "../../lib/preflight";
import { ISRAEL_PRICES, validIsraelPrice } from "../../lib/preflight/israel-prices";
import Autopilot from "../_preflight/autopilot";
import { getUsdRate } from "../../lib/dealpilot/fx";

export const dynamic = "force-dynamic";
export const metadata = { title: "התאמת מוצרים לפי צורך | DealPilot", alternates: { canonical: "/autopilot" } };

export default async function AutopilotPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, usdRate, catalog] = await Promise.all([searchParams, getUsdRate(), getCatalog()]);
  const types = visibleTypes();
  const offersByType = Object.fromEntries(types.map(({ id }) => [id, missionChoices(id, catalog.items, types).slice(0, 12).map(planOffer)]));
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 400) : undefined);
  return (
    <PublicShell>
      <main id="main" className="fp-wrap fp-section">
        <div className="fp-page-title">
          <span className="fp-kicker">התאמת מוצרים</span>
          <h1>תגידו מה הבעיה. נבנה תוכנית קנייה.</h1>
          <p className="fp-lead">כמה שאלות קצרות, ובסוף תקבלו תוכנית קנייה: מה לקנות, מה לרוב לא בקופסה, מה לחפש, מה לבדוק, וכמה זה עולה באמת.</p>
        </div>
        <Autopilot
          types={types}
          offersByType={offersByType}
          israelPrices={ISRAEL_PRICES.filter(validIsraelPrice)}
          usdRate={usdRate}
          initial={{ q: one(sp.q), t: one(sp.t), a: one(sp.a) }}
        />
      </main>
    </PublicShell>
  );
}
