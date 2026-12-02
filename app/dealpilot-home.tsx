import { IsraelOffers } from "./israel-offers";
import { getPublicOffers } from "../lib/providers/server";
import { offerPriceView } from "../lib/providers/offers";
import { OfferCard } from "./offer-card";
import { GUIDES } from "../lib/preflight/guides";
import { visibility } from "../lib/preflight/approvals";
import { MapPin, Globe, Eye, Scale, Wand2, BookOpen } from "lucide-react";
import { liveCategorySlugs } from "../lib/dealpilot/categories";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpLeft, ArrowLeft, BadgeCheck, ShieldCheck, Calculator, Search, Headphones, Camera, Home, PlugZap, Laptop, Sparkles } from "lucide-react";
import type { CatalogSnapshot } from "../lib/aliexpress/catalog";
import { BRANDS, identifyListedBrand } from "../lib/dealpilot/brands";
import type { PublicPromotions } from "../lib/aliexpress/banners";
import type { UsdRate } from "../lib/preflight/tax-estimate";
import type { CatalogItem } from "../lib/aliexpress/catalog";
import { PublicShell } from "./public-shell";
import BrandLogo from "./brand-logo";
import CampaignCarousel, { type PromoSlide } from "./campaign-carousel";
import { ProductCard } from "./product-card";
import HomeMarquee, { type MarqueeItem } from "./home-marquee";
import { thumbUrl } from "../lib/dealpilot/thumb";
import { BRAND } from "../lib/brand";
import ProductImage from "./product-image";
import { formatMoney } from "../lib/dealpilot/urls";
import { freshnessLabel } from "../lib/catalog-store/price-view";
import { productDisplayTitle } from "../lib/dealpilot/product-titles";
import { productsCount } from "../lib/dealpilot/copy";
import { HomePromotions } from "./promotion-products";

function imageOf(p: CatalogItem) { return p.image ?? null; }
function brandOf(p: CatalogItem) { return identifyListedBrand(p); }

const groups = [
  { key: "tech", label: "אביזרי טכנולוגיה", sub: "מטענים, כבלים ומתאמים", icon: Laptop, brands: ["ugreen","baseus","anker","xiaomi"] },
  { key: "home", label: "בית חכם", sub: "בית מחובר ונוח יותר", icon: Home, brands: ["yeelight","reolink","xiaomi"] },
  { key: "car", label: "מצלמות רכב", sub: "מותגים מוכרים לדרך", icon: Camera, brands: ["70mai","viofo","ddpai"] },
  { key: "audio", label: "אוזניות ואודיו", sub: "מותגי סאונד מוכרים", icon: Headphones, brands: ["soundcore","qcy","edifier"] },
  { key: "charging", label: "טעינה חכמה", sub: "פתרונות למחשב ולנייד", icon: PlugZap, brands: ["anker","baseus","ugreen"] },
  { key: "vacuum", label: "שואבים לבית", sub: "מותגים למטלות היומיום", icon: Sparkles, brands: ["dreame","roborock"] },
] as const;

type HomeData = {
  catalog: Promise<CatalogSnapshot>;
  promotions: Promise<PublicPromotions>;
  usdRate: Promise<UsdRate | null>;
};

function summarizeCatalog(items: CatalogItem[]) {
  const brandCounts = new Map<string, number>();
  for (const item of items) {
    const b = brandOf(item);
    if (b) brandCounts.set(b.slug, (brandCounts.get(b.slug) ?? 0) + 1);
  }
  const available = BRANDS.filter(b => (brandCounts.get(b.slug) ?? 0) > 0);
  const byCount = [...available].sort((a, b) => (brandCounts.get(b.slug) ?? 0) - (brandCounts.get(a.slug) ?? 0));
  return { items, brandCounts, available, byCount };
}

type HomeCatalogData = Promise<ReturnType<typeof summarizeCatalog>>;

function HomeCollections({ ranked, live }: {
  ranked: CatalogItem[];
  live: ReturnType<typeof liveCategorySlugs>;
}) {
  const imagesFor = (slugs: readonly string[]) =>
    ranked.filter(p => {const b = brandOf(p); return b && slugs.includes(b.slug) && imageOf(p);})
      .slice(0, 3).map(p => p.image!).filter(Boolean);
  const slides: PromoSlide[] = [];
  if (live.has("tech")) slides.push({key:"tech-brands",eyebrow:"מותגים שעושים את ההבדל",title:"טכנולוגיה עם שם מוכר.",subtitle:"מטענים, אביזרי מחשב ומוצרי סלולר של מותגים מזוהים מהקטלוג שלנו.",notice:"זהו אוסף מוצרים, לא מבצע עם הנחה מובטחת.",label:"גלו מותגי טכנולוגיה",href:"/categories/tech",external:false,tone:"midnight",images:imagesFor(["ugreen","baseus","anker","xiaomi"])});
  if (live.has("home")) slides.push({key:"smart-home",eyebrow:"חיים חכמים יותר",title:"מחדשים את הבית, חכם.",subtitle:"מוצרי בית חכם ומותגי ניקיון מוכרים, עם בדיקת עלות לפני הקנייה.",notice:"המחיר, המשלוח והזמינות הסופיים מוצגים בקופה.",label:"למותגים לבית",href:"/categories/home",external:false,tone:"emerald",images:imagesFor(["dreame","roborock","reolink","yeelight"])});
  // Evergreen slide so the hero never renders empty (the dated 11.11 slide ended 2026-11-19
  // and left a blank hero whenever no category was live). Makes no offer or price claim.
  if (!slides.length) slides.push({key:"catalog",eyebrow:"קטלוג מותגים מ־AliExpress",title:"מותגים שאתם מכירים. בודקים לפני שקונים.",subtitle:"מוצרים ממותגים מוכרים, עם מחיר מהספק, זמן הבדיקה שלו והערכת מס יבוא לישראל.",notice:"זהו אוסף מוצרים, לא מבצע. המחיר והמשלוח הסופיים מוצגים בקופה של AliExpress.",label:"לכל המוצרים",href:"/deals",external:false,tone:"midnight",images:imagesFor(["ugreen","baseus","anker","xiaomi"])});
  return <div className="bl-wrap dpb-hero-shell"><CampaignCarousel slides={slides}/></div>;
}

async function FeaturedProductGrid({ items, usdRate }: { items: CatalogItem[]; usdRate: HomeData["usdRate"] }) {
  const rate = await usdRate;
  return <div className="bl-grid">{items.map((p) => <ProductCard key={p.id} item={p} usdRate={rate}/>)}</div>;
}

async function HomeCatalog({ data, usdRate, middle }: { data: HomeCatalogData; usdRate: HomeData["usdRate"]; middle?: React.ReactNode }) {
  const { items, brandCounts, available, byCount } = await data;
  const ranked = [...items].sort((a, b) => (b.orders ?? 0) - (a.orders ?? 0));
  const featured = ranked.slice(0, 8);
  const live = liveCategorySlugs(items);

  // Moving strip: only brands with listed products, and the provider's best sellers.
  const logoItems: MarqueeItem[] = available.map((b) => ({
    key: b.slug, href: "/brands/" + b.slug, label: b.name + " - " + brandCounts.get(b.slug) + " מוצרים",
    node: <BrandLogo slug={b.slug} name={b.name} />,
  }));
  const sellerItems: MarqueeItem[] = ranked.filter((p) => p.image && (p.orders ?? 0) > 0).slice(0, 12).map((p) => ({
    key: p.id, href: "/products/" + p.id,
    label: productDisplayTitle(p.title, brandOf(p)?.name ?? null) + " · " + (p.orders ?? 0).toLocaleString("he-IL") + " מכירות מדווחות לפי הספק",
    // eslint-disable-next-line @next/next/no-img-element
    node: <><img src={thumbUrl(p.image!)} alt="" width={64} height={64} loading="lazy" decoding="async" referrerPolicy="no-referrer" /><span><b>{(p.orders ?? 0).toLocaleString("he-IL")}</b> מכירות מדווחות</span></>,
  }));

  const shelves = byCount
    .map((b) => ({ brand: b, items: ranked.filter((p) => brandOf(p)?.slug === b.slug).slice(0, 4) }))
    .filter((s) => s.items.length >= 2)
    .slice(0, 4);
  return <>
    <section className="bl-wrap sr-cats-wrap" aria-labelledby="sr-cats-title">
      <div className="bl-section-head"><div><h2 id="sr-cats-title">מה מחפשים היום?</h2></div></div>
      <div className="dpb-categories" role="list">
      {groups.map((g)=>{
        const picks = ranked.filter(p => {const b=brandOf(p); return b && (g.brands as readonly string[]).includes(b.slug) && p.image;});
        if (!picks.length) return null;
        const viaCategory = !(g.key === "audio" || g.key === "charging" || g.key === "vacuum");
        if (viaCategory && !live.has(g.key)) return null;
        const product = picks[0];
        const Icon = g.icon;
        const href = g.key === "audio" || g.key === "charging" || g.key === "vacuum" ? "/deals?q="+encodeURIComponent(g.brands[0]) : "/categories/" + g.key;
        return <Link className="dpb-category" href={href} key={g.key} role="listitem">
          <span className="dpb-category-copy"><Icon size={19} aria-hidden="true"/><strong>{g.label}</strong><small>{g.sub}</small><span className="dpb-category-button">למוצרים <ArrowUpLeft size={15} aria-hidden="true"/></span></span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={product.image ?? undefined} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"/>
        </Link>;
      })}
      </div>
    </section>
    {middle}
    <section className="bl-wrap bl-featured" id="products" aria-labelledby="bl-featured-title">
      <div className="bl-section-head"><div><h2 id="bl-featured-title">נבחרים מחו״ל</h2><p>הנמכרים ביותר ב־AliExpress לפי נתוני הספק. זה לא דירוג איכות. לכל מוצר מצורפת הערכת מסי יבוא.</p></div><Link href="/deals" className="bl-more">לכל המוצרים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
      {featured.length ? (
        <Suspense fallback={<p className="bl-empty-note" role="status">טוען מוצרים…</p>}>
          <FeaturedProductGrid items={featured} usdRate={usdRate}/>
        </Suspense>
      ) : <div className="bl-empty-note">ממתינים למוצרים ממותגים שעברו בדיקה.</div>}
    </section>
    <section className="bl-wrap dpb-brands" aria-labelledby="dpb-brands-title">
      <div className="bl-section-head"><div><h2 id="dpb-brands-title">המותגים שאתם מכירים</h2><p>מוצרים שמזוהים עם מותגים מוכרים ב־AliExpress. מוכר מורשה ומקוריות טרם אומתו.</p></div><Link href="/brands" className="bl-more">לעמוד המותגים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
      {available.length ? <div className="dpb-logo-grid">{available.slice(0,12).map(b =>
        <Link className="dpb-logo-tile" key={b.slug} href={"/brands/"+b.slug} aria-label={b.name + " - " + productsCount(brandCounts.get(b.slug) ?? 0)}><BrandLogo slug={b.slug} name={b.name}/><small aria-hidden="true">{productsCount(brandCounts.get(b.slug) ?? 0)}</small></Link>
      )}</div> : <div className="bl-empty-note">הקטלוג הממותג מתרענן. נציג רק מוצרים שעברו סינון.</div>}
    </section>
    <HomeMarquee label="מותגים ומוצרים נמכרים בקטלוג (נתוני מכירות של הספק)" rows={[{ key: "brands", items: logoItems }, { key: "sellers", items: sellerItems, reverse: true }]}/>
    {shelves.length > 0 && <section className="bl-wrap sr-shelves" aria-labelledby="sr-shelves-title">
      <div className="bl-section-head"><div><h2 id="sr-shelves-title">המדפים של המותגים</h2><p>המוצרים הנמכרים ביותר של כל מותג, לפי נתוני הספק. זה לא דירוג איכות.</p></div><Link href="/brands" className="bl-more">כל המותגים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
      <div className="sr-shelf-list">{shelves.map(({ brand, items }) => <article className="sr-shelf" key={brand.slug} aria-label={"מוצרי " + brand.name}>
        <header className="sr-shelf-head">
          <span className="sr-shelf-logo"><BrandLogo slug={brand.slug} name={brand.name}/></span>
          <span className="sr-shelf-count">{productsCount(brandCounts.get(brand.slug) ?? 0)} בקטלוג</span>
          <Link className="sr-shelf-all" href={"/brands/" + brand.slug}>לכל מוצרי <span dir="ltr">{brand.name}</span> <ArrowUpLeft size={15} aria-hidden="true"/></Link>
        </header>
        <ul className="sr-shelf-items">{items.map((p) => <li key={p.id}>
          <Link href={"/products/" + p.id} className="sr-mini">
            <span className="sr-mini-media"><ProductImage src={p.image} alt="" thumb lazy label={brand.name}/></span>
            <span className="sr-mini-title" dir="auto">{productDisplayTitle(p.title, brandOf(p)?.name ?? null)}</span>
            {p.price ? <strong dir="ltr">{formatMoney(p.price, p.currency)}</strong> : <strong className="is-none">אין מחיר עדכני</strong>}
            {p.price && <small className={freshnessLabel(p.priceObservedAt) ? undefined : "is-unknown"}>{freshnessLabel(p.priceObservedAt) ?? "זמן הבדיקה אינו ידוע"} · סופי בקופה</small>}
          </Link>
        </li>)}</ul>
      </article>)}</div>
    </section>}
    <HomeCollections ranked={ranked} live={live}/>
  </>;
}

async function QuickBrandLinks({ data }: { data: HomeCatalogData }) {
  const { byCount } = await data;
  if (!byCount.length) return null;
  return <div className="sr-quick" aria-label="מותגים מבוקשים">
    <span>מבוקשים:</span>
    {byCount.slice(0, 5).map((b) => <Link key={b.slug} href={"/brands/" + b.slug} dir="ltr">{b.name}</Link>)}
  </div>;
}

/** The two ways to buy, with honest counts. The Israel path never promises products it does not have. */
async function HeroPaths({ data }: { data: HomeCatalogData }) {
  const [{ items }, offers] = await Promise.all([data, getPublicOffers()]);
  const il = offers.length;
  return <nav className="tc-paths" aria-label="איפה קונים">
    <Link href="/deals?market=il" className="tc-path is-il">
      <span className="tc-path-icon" aria-hidden="true"><MapPin size={22} strokeWidth={2.2}/></span>
      <span className="tc-path-copy">
        <strong>קונים בישראל</strong>
        <span>{il ? `${il.toLocaleString("he-IL")} מוצרים מחנויות בישראל, במחיר שבדקנו` : "חנויות בישראל יופיעו כאן אחרי שנבדוק את המחירים שלהן"}</span>
        <small>בלי מסי יבוא · אחריות ומשלוח לפי החנות</small>
      </span>
      <ArrowLeft className="tc-path-go" size={20} aria-hidden="true"/>
    </Link>
    <Link href="/deals?market=abroad" className="tc-path is-abroad">
      <span className="tc-path-icon" aria-hidden="true"><Globe size={22} strokeWidth={2.2}/></span>
      <span className="tc-path-copy">
        <strong>קונים מחו״ל</strong>
        <span>{items.length ? `${items.length.toLocaleString("he-IL")} מוצרים מ־AliExpress, מסוננים לפי מותג` : "מוצרי מותגים מ־AliExpress"}</span>
        <small>הערכת מסי יבוא לכל מוצר · מחיר סופי בקופה</small>
      </span>
      <ArrowLeft className="tc-path-go" size={20} aria-hidden="true"/>
    </Link>
  </nav>;
}

/** Discounts from Israeli stores, only when the previous price came from the same verified check. */
async function IsraelDiscounts() {
  const offers = (await getPublicOffers()).filter((o) => offerPriceView(o).discountPercent !== null);
  if (!offers.length) return null;
  return <div className="bl-grid tc-deals-grid">{offers.slice(0, 4).map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement="home"/>)}</div>;
}

const TOOLS = [
  { href: "/missions", icon: Scale, title: "מחשבון עלות ומסי יבוא", text: "כמה יעלה מוצר מחו״ל עד הבית, כולל מע״מ ומכס כשהם חלים." },
  { href: "/compare/chargers-65w", icon: Eye, title: "השוואת מטעני 65W", text: "מותגים, מחיר ותנאים שצריך לבדוק לפני שמזמינים." },
  { href: "/autopilot", icon: Wand2, title: "התאמת מוצר לצורך", text: "מתארים מה צריך, ומקבלים רשימת בדיקה לפני רכישה." },
  { href: "/watchlist", icon: BookOpen, title: "מעקב מחירים", text: "שומרים מוצר ורואים כשהמחיר שבדקנו משתנה." },
] as const;

function HomeTools() {
  return <section className="bl-wrap tc-tools" aria-labelledby="tc-tools-title">
    <div className="bl-section-head"><div><h2 id="tc-tools-title">כלי קנייה</h2><p>לפני שעוברים לחנות: לחשב, להשוות ולבדוק מה חסר.</p></div><Link href="/missions" className="bl-more">לכל הכלים</Link></div>
    <ul className="tc-tool-list">{TOOLS.map((t) => { const Icon = t.icon; return <li key={t.href}>
      <Link href={t.href}><Icon size={20} aria-hidden="true"/><span><strong>{t.title}</strong><small>{t.text}</small></span><ArrowLeft size={18} aria-hidden="true" className="tc-tool-go"/></Link>
    </li>; })}</ul>
  </section>;
}

function HomeGuides() {
  const guides = GUIDES.filter((g) => visibility("guide:" + g.slug).status === "approved").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  if (!guides.length) return null;
  return <section className="bl-wrap tc-guides" aria-labelledby="tc-guides-title">
    <div className="bl-section-head"><div><h2 id="tc-guides-title">מדריכי קנייה</h2><p>תשובות קצרות לשאלות שעולות לפני שמזמינים.</p></div><Link href="/guides" className="bl-more">לכל המדריכים</Link></div>
    <ul className="tc-guide-list">{guides.map((g) => <li key={g.slug}><Link href={"/guides/" + g.slug}><strong>{g.title}</strong><span>{g.summary}</span></Link></li>)}</ul>
  </section>;
}

export default function DealPilotHome({ catalog, promotions, usdRate }: HomeData) {
  const data = catalog.then(({ items }) => summarizeCatalog(items));
  const middle = <>
    <section className="bl-wrap tc-hot" aria-labelledby="tc-hot-title">
      <div className="bl-section-head"><div><h2 id="tc-hot-title">מבצעים חמים</h2><p>הנחות מחנויות בישראל שבדקנו, ומבצעי AliExpress לקונים בישראל.</p></div><Link href="/promotions" className="bl-more">לכל המבצעים</Link></div>
      <Suspense fallback={null}><IsraelDiscounts/></Suspense>
      <div className="dp-promotion-home">
        {/* Below the fold now: no placeholder banner, so a streamed fallback never duplicates the real one. */}
        <Suspense fallback={null}><HomePromotions catalog={catalog} promotions={promotions} /></Suspense>
      </div>
    </section>
    <Suspense fallback={null}><IsraelOffers limit={8} placement="home" title="נבחרים בישראל"/></Suspense>
  </>;
  return <PublicShell><main id="main" className="dpb-main bl-home sr-home">
    <section className="sr-hero tc-hero" aria-labelledby="bl-hero-title">
      <div className="bl-wrap sr-hero-grid">
        <div className="sr-hero-copy">
          <h1 id="bl-hero-title">בארץ או בחו״ל? <mark>{BRAND.name},</mark> איפה משתלם.</h1>
          <p className="sr-hero-lead">מוצרים של מותגים מוכרים, עם המחיר שבדקנו ומתי בדקנו אותו, והערכת מסי יבוא כשקונים מחו״ל.</p>
          <form action="/search" className="sr-hero-search" role="search" aria-label="חיפוש מוצרים">
            <Search size={20} aria-hidden="true"/>
            <input name="q" maxLength={80} placeholder="איזה מוצר או מותג מחפשים?" aria-label="חיפוש מוצר או מותג"/>
            <button type="submit">חיפוש</button>
          </form>
          <Suspense fallback={<div className="sr-quick sr-quick-loading" aria-hidden="true"/>}>
            <QuickBrandLinks data={data}/>
          </Suspense>
        </div>
        <Suspense fallback={<div className="tc-paths" aria-hidden="true"/>}>
          <HeroPaths data={data}/>
        </Suspense>
      </div>
    </section>
    <Suspense fallback={<p className="bl-wrap bl-empty-note" role="status">טוען מוצרים…</p>}>
      <HomeCatalog data={data} usdRate={usdRate} middle={middle}/>
    </Suspense>
    <HomeTools/>
    <HomeGuides/>
    <section className="bl-wrap bl-trust"><ShieldCheck size={20} aria-hidden="true"/><p>{BRAND.name} הוא אתר עצמאי להשוואת מידע על מוצרים, ולא חנות. חלק מהקישורים הם קישורי שותפים: אם תקנו דרכם ייתכן שנקבל עמלה, בלי עלות נוספת לכם. זיהוי מותג אינו אימות מקוריות. המחיר, המלאי, המשלוח והאחריות נקבעים אצל החנות. <Link href="/disclosure">גילוי נאות</Link></p></section>
  </main></PublicShell>;
}
