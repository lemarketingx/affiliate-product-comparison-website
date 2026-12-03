import Link from "next/link";
import { Suspense } from "react";
import { ConsentPreferencesButton } from "./consent-preferences-button";
import { ArrowUpLeft, Search, Menu, House, Headphones, Car, Dumbbell } from "lucide-react";
import { categories } from "../lib/dealpilot/categories";
import { BRAND } from "../lib/brand";
import NavLinks from "./nav-links";
import BrandLogo from "./brand-logo";
import { productsCount } from "../lib/dealpilot/copy";

/** The symbol: a price tag with a check, over the "bottom line" bar. Name-neutral. */
export function BrandSymbol({ size = 34, inverted = false }: { size?: number; inverted?: boolean }) {
  const bg = inverted ? "#FAFAF7" : "#121417";
  const fg = inverted ? "#121417" : "#FAFAF7";
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill={bg} />
      <path d="M24 13h24a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5H24L11 26z" fill={fg} />
      <circle cx="22" cy="26" r="3.6" fill={bg} />
      <path d="M29 26.5l4 4 8-9" fill="none" stroke={bg} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="13" y="46" width="40" height="6.5" rx="3.25" fill="#FFD43B" />
    </svg>
  );
}

/** Logo lockup: symbol + the (swappable) brand name from lib/brand.ts. */
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link className={"bl-brand" + (light ? " is-light" : "")} href="/" aria-label={BRAND.name + " בית"}>
      <BrandSymbol inverted={light} />
      <span className="bl-wordmark" dir="auto">{BRAND.name}</span>
    </Link>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fp bl-shell">
      <a className="fp-skip" href="#main">
        דילוג לתוכן
      </a>
      <div className="bl-topline">
        <div className="bl-wrap">
          <span>קונים בארץ או בחו״ל · מחיר שנבדק ומועד הבדיקה · הערכת מסי יבוא</span>
          <Link href="/about">
            איך אנחנו עובדים <ArrowUpLeft size={12} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <header className="bl-header">
        <div className="bl-wrap bl-header-row">
          <Brand />
          <form action="/search" className="bl-search" role="search">
            <Search size={18} aria-hidden="true" className="bl-search-icon" />
            <input name="q" maxLength={80} placeholder="מותג, דגם או מוצר: למשל Soundcore, 70mai" aria-label="חיפוש מותגים ומוצרים" />
            <button type="submit" aria-label="חיפוש">
              חיפוש
            </button>
          </form>
          <nav className="bl-nav" aria-label="ניווט ראשי">
            <Suspense fallback={null}><NavLinks /></Suspense>
          </nav>
          <details className="dp-mobile-menu bl-menu">
            <summary aria-label="פתיחת תפריט">
              <Menu aria-hidden="true" />
            </summary>
            <nav aria-label="ניווט נייד">
              <Suspense fallback={null}><NavLinks mobile /></Suspense>
              <Link href="/guides">מדריכי קנייה</Link>
            </nav>
          </details>
        </div>
      </header>
      {children}
      <footer className="bl-footer">
        <div className="bl-wrap">
          <div className="bl-footer-top">
            <div className="bl-footer-brand">
              <Brand light />
              <p>{BRAND.tagline}. מוצרים של מותגים מוכרים, עם מחיר שנבדק ומועד הבדיקה, ואומדן מסי יבוא כשקונים מחו״ל.</p>
            </div>
            <div>
              <strong>לגלות</strong>
              <Link href="/deals?market=il">קונים בישראל</Link>
              <Link href="/deals?market=abroad">קונים מחו״ל</Link>
              <Link href="/promotions">מבצעים</Link>
              <Link href="/brands">מותגים</Link>
              <Link href="/categories">קטגוריות</Link>
              <Link href="/guides">מדריכי קנייה</Link>
              <Link href="/missions">כלי קנייה ומחשבונים</Link>
              <Link href="/compare/chargers-65w">השוואת מטעני 65W</Link>
              <Link href="/watchlist">מעקב המחירים שלי</Link>
            </div>
            <div>
              <strong>טוב לדעת</strong>
              <Link href="/about">אודות {BRAND.name}</Link>
              <Link href="/disclosure">גילוי נאות</Link>
              <Link href="/privacy">פרטיות</Link>
              <Link href="/terms">תנאי שימוש</Link>
              <ConsentPreferencesButton />
            </div>
            <div className="bl-footer-note">
              <strong>השורה התחתונה על השקיפות</strong>
              <p>חלק מקישורי הקנייה עשויים לזכות אותנו בעמלה. המחיר הסופי ותנאי הרכישה נקבעים בחנות שאליה עוברים (KSP או AliExpress).</p>
            </div>
          </div>
          <div className="bl-footer-bottom">
            <span>© {new Date().getFullYear()} {BRAND.name}</span>
            <span>אתר ישראלי עצמאי. איננו קשורים ל־KSP, ל־AliExpress או למותגים המוצגים.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

const icons: Record<string, typeof House> = { home: House, tech: Headphones, car: Car, sport: Dumbbell };

/** Category tiles for categories that hold verified products. */
export type CategoryInfo = { count: number; brands: { slug: string; name: string }[] };
export function CategoryLinks({ live, info }: { live: Set<string>; info?: Map<string, CategoryInfo> }) {
  return (
    <div className="bl-cats">
      {categories.filter((c) => live.has(c.slug)).map((c) => {
        const Icon = icons[c.slug] ?? House;
        return (
          <Link className="bl-cat" href={"/categories/" + c.slug} key={c.slug}>
            <Icon size={24} strokeWidth={1.7} aria-hidden="true" />
            <strong>{c.label}</strong>
            <p>{c.description}</p>
            {info?.get(c.slug) && (
              <span className="sr-cat-meta">
                <span className="sr-cat-count">{productsCount(info.get(c.slug)!.count)}</span>
                <span className="sr-cat-brands">
                  {info.get(c.slug)!.brands.slice(0, 4).map((b) => <BrandLogo key={b.slug} slug={b.slug} name={b.name} compact />)}
                </span>
              </span>
            )}
            <span className="bl-cat-go">
              למוצרים <ArrowUpLeft size={15} aria-hidden="true" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
