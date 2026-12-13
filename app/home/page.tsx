import type { Metadata } from "next";
import { PublicShell } from "../public-shell";
import { HomeApp } from "./home-app";
import { TrackBeacon } from "../track-beacon";
import "../start/start.css";
import "./home.css";

export const metadata: Metadata = {
  title: "הבית שלי | תכל׳ס HOME",
  description: "המוצרים שיש לכם בבית, האחריות והתחזוקה שלהם. נשמר בדפדפן שלכם בלבד.",
  alternates: { canonical: "/home" },
  robots: { index: false, follow: true },
};

export default function HomePage() {
  return (
    <PublicShell>
      <main id="main" className="st-wrap hm">
        <header className="st-hero">
          <p className="st-kicker">תכל׳ס HOME · הבית שלי</p>
          <h1>כל מה שיש לכם בבית, במקום אחד</h1>
          <p className="st-lead">אחריות, תחזוקה וחלקים מתכלים. הרשימה נשמרת בדפדפן הזה בלבד ולא נשלחת אלינו.</p>
        </header>
        <TrackBeacon engine="home" event="home_return" />
        <HomeApp />
      </main>
    </PublicShell>
  );
}
