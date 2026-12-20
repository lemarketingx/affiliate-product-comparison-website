import type { Metadata } from "next";
import { ConsentBasedAnalytics } from "./consent-based-analytics";
import { siteOrigin } from "../lib/site-url";
import "./globals.css";
import "./dealpilot.css";
import "./welcoming.css";
import "./storefront.css";
import "./bottomline.css";
import "./showroom.css";
import "./tachles.css";
import "./atelier.css";
import "./ds.css";
import "./redesign.css";
import { CardSpotlight } from "./card-spotlight";
import { DemoBanner } from "./demo-banner";
import { previewMode } from "../lib/preview-mode";

const metadataBase: Metadata = {
  title: "מה שווה | קונים בישראל או מחו״ל, בודקים מחיר לפני שקונים",
  description:
    "מוצרים מחנויות בישראל (KSP) ומחו״ל (AliExpress) במקום אחד: מחיר מהחנות עם מועד העדכון, והערכת מסי יבוא כשקונים מחו״ל. המחיר הסופי נקבע בקופה.",
  metadataBase: new URL(siteOrigin()),
  openGraph: {
    title: "מה שווה | בודקים מחיר לפני שקונים",
    description: "מוצרים מחנויות בישראל ומחו״ל, מחיר עם מועד העדכון והערכת מסי יבוא. בדקו את הפרטים לפני קנייה.",
    locale: "he_IL",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "מה שווה: פחות לחפש. יותר לחסוך." }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  robots: { index: true, follow: true },
  // TACHLES property only. Override with GOOGLE_SITE_VERIFICATION in Vercel when the property or domain changes; never a FINZO token.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION?.trim() || "uHRr4qQiJ7sZvzp_X-cN0OzNIMyoXDHVKwsb_76xjdc" },
};

export function generateMetadata(): Metadata {
  // Preview/demo environments are never indexed and carry no Search Console token.
  if (previewMode()) return { ...metadataBase, robots: { index: false, follow: false }, verification: undefined };
  return metadataBase;
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <meta name="theme-color" content="#111111" />
        {/* The page h1 is the LCP element: fetch its bold Hebrew face with the HTML, not after the CSS. */}
        <link rel="preload" href="/fonts/heebo/heebo-hebrew-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body><DemoBanner />{children}<CardSpotlight /><ConsentBasedAnalytics /></body>
    </html>
  );
}
