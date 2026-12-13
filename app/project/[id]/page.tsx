import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "../../public-shell";
import { getCatalog } from "../../../lib/aliexpress/catalog";
import { findVisibleType, visibleTypes } from "../../../lib/preflight";
import { decodeAnswers } from "../../../lib/preflight/plan";
import { decodeState } from "../../../lib/tachles/basket";
import { offerMap, type Listing } from "../../../lib/tachles/project";
import Builder from "./builder";
import { TrackBeacon } from "../../track-beacon";
import "../../start/start.css";
import "./project.css";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const type = findVisibleType((await params).id);
  return {
    title: type ? `תכנון פרויקט: ${type.name} | תכל׳ס` : "פרויקט | תכל׳ס",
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
  return (
    <PublicShell>
      <main id="main" className="st-wrap pj-wrap">
        <TrackBeacon engine="project" event="project_started" template={type.id} />
        <Builder type={type} offers={offers} nowMs={Date.now()} initialAnswers={decodeAnswers(one(sp.a))} initialState={decodeState(one(sp.s))} />
      </main>
    </PublicShell>
  );
}
