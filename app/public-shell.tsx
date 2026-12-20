import Link from "next/link";
import { Suspense } from "react";
import { ConsentPreferencesButton } from "./consent-preferences-button";
import { ArrowUpLeft, Search, Menu, House, Headphones, Car, Dumbbell } from "lucide-react";
import { categories } from "../lib/dealpilot/categories";
import { BRAND } from "../lib/brand";
import NavLinks from "./nav-links";
import { CATALOG_LINKS, PUBLIC_NAV_LINKS } from "../lib/dealpilot/public-navigation";
import BrandLogo from "./brand-logo";
import { productsCount } from "../lib/dealpilot/copy";

/** The app icon from the approved brand kit (public/brand/icon.svg): navy tile, white shin and the coral bottom-line bar. */
export function BrandSymbol({ size = 34 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG: next/image adds nothing here.
  return <img src="/brand/icon.svg" width={size} height={size} alt="" aria-hidden="true" decoding="async" />;
}

/** The lime swoosh from the approved concept (brand book 1.0): the one decorative motif. */
export function BrandSwoosh({ className = "t-swoosh" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M2 21C66 8 170 1 298 7c-104 2-196 8-296 14z" fill="currentColor" />
    </svg>
  );
}

/** The logo from the approved brand kit: Hebrew lockup, light or dark background. Name: lib/brand.ts. */
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link className={"bl-brand" + (light ? " is-light" : "")} href="/" aria-label={BRAND.name + ": לדף הבית"}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG with fixed dimensions: no layout shift. */}
      <img className="t-logo" src={light ? "/brand/logo-hebrew-reverse.svg" : "/brand/logo-hebrew.svg"} width={387} height={109} alt={BRAND.name} />
    </Link>
  );
}

export function PublicShell({ children, homeSearch = false }: { children: React.ReactNode; homeSearch?: boolean }) {
  return (
    <div className="fp bl-shell">
      <a className="fp-skip" href="#main">
        דילוג לתוכן
      </a>
      {homeSearch ? <header className="bl-header fit-home-nav">
        <nav className="bl-wrap bl-header-row" aria-label="ניווט ראשי">
          {PUBLIC_NAV_LINKS.map((item) => <Link key={item.href} href={item.href} prefetch={false}>
            {item.href === "/deals" ? item.mobile : item.label}
          </Link>)}
          <Link href="/about" prefetch={false}>איך אנחנו עובדים</Link>
        </nav>
      </header> : <><div className="bl-topline">
        <div className="bl-wrap">
          <span>קונים נכון, לא סתם · מחיר שנבדק ומועד הבדיקה · בלי המצאות</span>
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
        <div className="ds-subnav">
          <nav className="bl-wrap" aria-label="קטלוג">
            <span>בקטלוג:</span>
            {CATALOG_LINKS.map((l) => <Link key={l.href} href={l.href} prefetch={false}>{l.label}</Link>)}
          </nav>
        </div>
      </header></>}
      {children}
      {homeSearch ? <footer className="fit-home-footer">
        <span>מה שווה · אתר השוואה עצמאי</span>
        <nav aria-label="מידע ושקיפות">
          <Link href="/disclosure">גילוי נאות</Link>
          <Link href="/privacy">פרטיות</Link>
          <Link href="/terms">תנאי שימוש</Link>
          <ConsentPreferencesButton />
        </nav>
      </footer> : <footer className="bl-footer">
        <div className="bl-wrap">
          <div className="bl-footer-top">
            <div className="bl-footer-brand">
              <Brand light />
              <p className="t-slogan"><span className="t-swoosh-wrap">{BRAND.slogan}<BrandSwoosh /></span></p>
              <p>מוצרים של מותגים מוכרים, עם מחיר שנבדק ומועד הבדיקה, ואומדן מסי יבוא כשקונים מחו״ל.</p>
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
      </footer>}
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
