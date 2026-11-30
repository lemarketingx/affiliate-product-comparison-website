import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpLeft } from "lucide-react";
import { PublicShell } from "../../public-shell";
import { PlanProducts } from "../../_preflight/plan-products";
import { planOffer } from "../../_preflight/plan-offer-data";
import { findVisibleType, visibleTypes } from "../../../lib/preflight";
import { buildPlan } from "../../../lib/preflight/plan";
import { missionChoices } from "../../../lib/preflight/catalog-matches";
import { pricesFor } from "../../../lib/preflight/israel-prices";
import { getCatalog } from "../../../lib/aliexpress/catalog";
import { getUsdRate } from "../../../lib/dealpilot/fx";
import { Manifest } from "../../_preflight/manifest";
import { SearchTerms } from "../../_preflight/search-terms";
import { Briefing } from "../../_preflight/briefing";
import { DraftBanner } from "../../_preflight/claim";
import { StorageCalc } from "../../_preflight/storage-calc";
import { PowerbankCalc } from "../../_preflight/powerbank-calc";
import { CostCalc } from "../../_preflight/cost-calc";
import { Terms } from "../../_preflight/term";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = findVisibleType(slug);
  return { title: t ? t.name + ": תדריך קנייה | DealPilot" : "יעד לא נמצא | DealPilot", description: t?.need, alternates: { canonical: "/missions/" + slug } };
}

export default async function Mission({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const type = findVisibleType(slug);
  if (!type) notFound();
  const plan = buildPlan(type);
  const all = visibleTypes();
  const [catalog, usdRate] = await Promise.all([getCatalog(), getUsdRate()]);
  const products = missionChoices(type.id, catalog.items, all).slice(0, 5).map(planOffer);
  const questionTerms = [...new Set(type.questions.flatMap((q) => q.terms ?? []))];
  return (
    <PublicShell>
      <main id="main" className="fp-wrap fp-mission">
        <nav className="fp-crumbs" aria-label="מיקום">
          <Link href="/">בית</Link><span>/</span><Link href="/missions">יעדים</Link><span>/ {type.name}</span>
        </nav>
        <header className="fp-mission-hero">
          <div>
            <span className="fp-kicker">יעד <span dir="ltr">TLV→{type.code}</span> · {type.group}</span>
            <h1>{type.name}</h1>
            <p className="fp-lead">{type.need}</p>
            <div className="fp-actions">
              <Link className="fp-btn" href={"/autopilot?t=" + type.id}>התאימו לי תוכנית קנייה <ArrowUpLeft size={18} /></Link>
            </div>
          </div>
          <div className="fp-mission-board" aria-hidden="true">
            <span>FROM</span><strong>TLV</strong>
            <span>TO</span><strong>{type.code}</strong>
            <span>GATE</span><strong>{String(plan.items.length).padStart(2, "0")}</strong>
          </div>
        </header>
        <DraftBanner status={type.status} />
        {questionTerms.length > 0 && (
          <section className="fp-mission-terms" aria-label="מונחים שכדאי להכיר">
            <span>מונחים שכדאי להכיר לפני שמתחילים:</span>
            <Terms ids={questionTerms} />
          </section>
        )}
        <PlanProducts offers={products} placement="mission" />
        <div className="fp-mission-grid">
          <div>
            <Manifest items={plan.items} code={type.code} />
            <SearchTerms terms={plan.search} />
          </div>
          <div>
            {plan.calculators.includes("storage") && <StorageCalc media={type.id === "security-recorder" ? "hdd" : "sd"} />}
            {type.id === "powerbank" && <PowerbankCalc />}
            <CostCalc
              apiPriceILS={null}
              accessories={plan.items.filter((i) => i.status === "required" && i.search).map((i) => i.label)}
              israelPrices={pricesFor(type.id)}
              usdRate={usdRate}
            />
          </div>
        </div>
        <Briefing plan={plan} />
      </main>
    </PublicShell>
  );
}
