import type { Metadata } from "next";
import { PublicShell } from "../public-shell";
import { HomeApp } from "./home-app";
import { TrackBeacon } from "../track-beacon";
import { HandoffBar } from "../handoff-bar";
import { parseHandoff } from "../../lib/tachles/handoff";
import { FIT_MODELS, modelKey, modelLabel } from "../../lib/fit/reference";
import "../start/start.css";
import "./home.css";

export const metadata: Metadata = {
  title: "הבית שלי | תכל׳ס HOME",
  description: "המוצרים שיש לכם בבית, האחריות והתחזוקה שלהם. נשמר בדפדפן שלכם בלבד.",
  alternates: { canonical: "/home" },
  robots: { index: false, follow: true },
};

type SP = Record<string, string | string[] | undefined>;
const plain = (v: string | string[] | undefined) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) : "");

export default async function HomePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const h = parseHandoff(sp);
  const name = plain(sp.add);
  const m = h.model ? FIT_MODELS.find((x) => modelKey(x) === h.model) : null;
  // The visitor confirms before anything is saved: a hand-off only pre-fills the add form.
  const prefill = name ? { name, model: m ? modelLabel(m) : "", budget: h.budget } : null;
  return (
    <PublicShell>
      <main id="main" className="st-wrap hm">
        <header className="st-hero">
          <p className="st-kicker">תכל׳ס HOME · הבית שלי</p>
          <h1>כל מה שיש לכם בבית, במקום אחד</h1>
          <p className="st-lead">אחריות, תחזוקה וחלקים מתכלים. הרשימה נשמרת בדפדפן הזה בלבד ולא נשלחת אלינו.</p>
        </header>
        <HandoffBar sp={sp} />
        <TrackBeacon engine="home" event="home_return" />
        <HomeApp prefill={prefill} />
      </main>
    </PublicShell>
  );
}
