import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "../../public-shell";
import { getCatalog } from "../../../lib/aliexpress/catalog";
import { findVisibleType, visibleTypes } from "../../../lib/preflight";
import { decodeAnswers } from "../../../lib/preflight/plan";
import { decodeState } from "../../../lib/tachles/basket";
import { offerMap, type Listing } from "../../../lib/tachles/project";
import { buildPlan } from "../../../lib/preflight/plan";
import { KSP_LINE_RULES, kspRuleKey, kspToOffer, matchKspOffers } from "../../../lib/tachles/ksp-lines";
import { getOfferPage } from "../../../lib/providers/server";
import Builder from "./builder";
import { HandoffBar } from "../../handoff-bar";
import { getUsdRate } from "../../../lib/dealpilot/fx";
import { nowMs } from "../../../lib/tachles/clock";
import { routeIntent } from "../../../lib/tachles/intent";
import { TrackBeacon } from "../../track-beacon";
import "../../start/start.css";
import "./project.css";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const type = findVisibleType((await params).id);
  return {
    title: type ? `תכנון פרויקט: ${type.name} | מה שווה` : "פרויקט | מה שווה",
    alternates: { canonical: type ? "/project/" + type.id : "/project" },
    // Prototype on a feature branch: indexable only after the owner adopts it.
    robots: { index: false, follow: true },
  };
}

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const type = findVisibleType(id);
  if (!type) notFound();
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 800) : undefined);
  const catalog = await getCatalog();
  const listings: Listing[] = catalog.items.map((i) => ({
    id: i.id, title: i.title, price: i.price, currency: i.currency, affiliateUrl: i.affiliateUrl,
    priceObservedAt: i.priceObservedAt ?? null, priceStatus: i.priceStatus,
  }));
  const offers = offerMap(type, listings, visibleTypes());
  // KSP (Israel) offers for the components whose name rule is defined; at most one query per component, cached by the offers layer.
  await Promise.all(buildPlan(type).items.filter((it) => it.status !== "in_box" && KSP_LINE_RULES[kspRuleKey(type.id, it.id)]).map(async (it) => {
    const page = await getOfferPage({ q: KSP_LINE_RULES[kspRuleKey(type.id, it.id)].q, sort: "relevance" }, 40);
    const hits = matchKspOffers(type.id, it.id, page.items).map(kspToOffer);
    if (hits.length) offers[it.id] = [...(offers[it.id] ?? []), ...hits];
  }));
  const usd = await getUsdRate();
  // Free text: understood by the same deterministic router as /start. A different template is only suggested, never forced.
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 200) : "";
  const routed = q ? routeIntent(q) : null;
  const suggestion = routed?.typeId && routed.typeId !== type.id ? { id: routed.typeId, name: visibleTypes().find((t) => t.id === routed.typeId)?.name ?? routed.typeId } : null;
  const state = decodeState(one(sp.s));
  if (state.budget === null && routed?.budgetIls) state.budget = routed.budgetIls;
  return (
    <PublicShell>
      <main id="main" className="st-wrap pj-wrap">
        <HandoffBar sp={sp} />
        <TrackBeacon engine="project" event="project_started" template={type.id} />
        <Builder type={type} offers={offers} nowMs={nowMs()} initialAnswers={decodeAnswers(one(sp.a))} initialState={state} usdIls={usd?.rate ?? null} freeText={{ q, suggestion, understood: !!routed && routed.intent !== "unknown" && (!!routed.typeId || routed.confidence !== "low") }} />
      </main>
    </PublicShell>
  );
}
