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
import { HomePromotions, PromotionBanner } from "./promotion-products";
import { IMPORT_TAX } from "../lib/preflight/import-tax";
import { estimateImportTax } from "../lib/preflight/tax-estimate";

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

/** Best sellers whose listed price is under the personal-import exemption.
 *  Hidden without an official exchange rate: exemption is never guessed. */
async function ExemptShelf({ ranked, usdRate }: { ranked: CatalogItem[]; usdRate: HomeData["usdRate"] }) {
  const rate = await usdRate;
  if (!rate || IMPORT_TAX.exemptionUsd === null) return null;
  const perBrand = new Map<string, number>();
  const picks: CatalogItem[] = [];
  for (const p of ranked) {
    if (picks.length >= 8) break;
    if (!p.image || !p.price || p.currency !== "ILS") continue;
    if (estimateImportTax(Number(p.price), rate, IMPORT_TAX).status !== "exempt") continue;
    const slug = brandOf(p)?.slug ?? "";
    if ((perBrand.get(slug) ?? 0) >= 2) continue;
    perBrand.set(slug, (perBrand.get(slug) ?? 0) + 1);
    picks.push(p);
  }
  if (picks.length < 4) return null;
  return <section className="bl-wrap bl-featured sr-exempt" aria-labelledby="sr-exempt-title">
    <div className="bl-section-head"><div>
      <p className="sr-eyebrow">בלי מע״מ ומכס ביבוא אישי</p>
      <h2 id="sr-exempt-title">נמכרים ביותר עד {IMPORT_TAX.exemptionUsd}$</h2>
      <p>מוצרים שהמחיר שלהם מתחת לתקרת הפטור ({IMPORT_TAX.exemptionUsd}$ לפי שער {rate.rate} ₪), לפי מכירות מדווחות של הספק. כמה פריטים מאותו מוכר נספרים יחד. ההערכה היא לפני משלוח, והחיוב הסופי נקבע בקופה.</p>
    </div><Link href="/deals?tax=exempt&sort=orders" className="bl-more">לכל המוצרים הפטורים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
    <div className="bl-grid">{picks.map((p) => <ProductCard key={p.id} item={p} usdRate={rate}/>)}</div>
  </section>;
}

async function HomeCatalog({ data, usdRate }: { data: HomeCatalogData; usdRate: HomeData["usdRate"] }) {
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
    <HomeMarquee label="מותגים ומוצרים נמכרים בקטלוג (נתוני מכירות של הספק)" rows={[{ key: "brands", items: logoItems }, { key: "sellers", items: sellerItems, reverse: true }]}/>
    <Suspense fallback={null}><ExemptShelf ranked={ranked} usdRate={usdRate}/></Suspense>
    {shelves.length > 0 && <section className="bl-wrap sr-shelves" aria-labelledby="sr-shelves-title">
      <div className="bl-section-head"><div><p className="sr-eyebrow">קונים לפי מותג</p><h2 id="sr-shelves-title">המדפים של המותגים</h2><p>המוצרים הנמכרים ביותר של כל מותג, לפי נתוני הספק. זה לא דירוג איכות.</p></div><Link href="/brands" className="bl-more">כל המותגים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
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
    <section className="bl-wrap dpb-brands" aria-labelledby="dpb-brands-title">
      <div className="bl-section-head"><div><p className="sr-eyebrow">מדריך המותגים</p><h2 id="dpb-brands-title">המותגים שאתם מכירים</h2><p>מוצרים שמזוהים עם מותגים מוכרים ב־AliExpress. מוכר מורשה ומקוריות טרם אומתו.</p></div><Link href="/brands" className="bl-more">לעמוד המותגים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
      {available.length ? <div className="dpb-logo-grid">{available.slice(0,12).map(b =>
        <Link className="dpb-logo-tile" key={b.slug} href={"/brands/"+b.slug} aria-label={b.name + " - " + productsCount(brandCounts.get(b.slug) ?? 0)}><BrandLogo slug={b.slug} name={b.name}/><small aria-hidden="true">{productsCount(brandCounts.get(b.slug) ?? 0)}</small></Link>
      )}</div> : <div className="bl-empty-note">הקטלוג הממותג מתרענן. נציג רק מוצרים שעברו סינון.</div>}
    </section>
    <section className="bl-wrap sr-cats-wrap" aria-labelledby="sr-cats-title">
      <div className="bl-section-head"><div><p className="sr-eyebrow">לפי תחום</p><h2 id="sr-cats-title">מה מחפשים היום?</h2></div></div>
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
    <section className="bl-wrap bl-featured" id="products" aria-labelledby="bl-featured-title">
      <div className="bl-section-head"><div><p className="sr-eyebrow">הנמכרים ביותר</p><h2 id="bl-featured-title">פופולריים לפי נתוני הספק</h2><p>מוצרים שסודרו לפי מספר מכירות מדווח. זה לא דירוג איכות או המלצה אישית.</p></div><Link href="/deals" className="bl-more">לכל המוצרים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
      {featured.length ? (
        <Suspense fallback={<p className="bl-empty-note" role="status">טוען מוצרים…</p>}>
          <FeaturedProductGrid items={featured} usdRate={usdRate}/>
        </Suspense>
      ) : <div className="bl-empty-note">ממתינים למוצרים ממותגים שעברו בדיקה.</div>}
    </section>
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

async function HeroBrandWall({ data }: { data: HomeCatalogData }) {
  const { byCount, brandCounts } = await data;
  if (!byCount.length) return null;
  return <nav className="sr-wall" aria-label="המותגים עם הכי הרבה מוצרים בקטלוג">
    {byCount.slice(0, 9).map((b) => <Link key={b.slug} href={"/brands/" + b.slug} className="sr-wall-tile" aria-label={b.name + " - " + productsCount(brandCounts.get(b.slug) ?? 0)}>
      <BrandLogo slug={b.slug} name={b.name}/>
      <small>{productsCount(brandCounts.get(b.slug) ?? 0)}</small>
    </Link>)}
  </nav>;
}

export default function DealPilotHome({ catalog, promotions, usdRate }: HomeData) {
  const data = catalog.then(({ items }) => summarizeCatalog(items));
  return <PublicShell><main id="main" className="dpb-main bl-home sr-home">
    <aside className="bl-wrap dp-promotion-home" aria-labelledby="home-promotions-title">
      <Suspense fallback={<PromotionBanner />}><HomePromotions catalog={catalog} promotions={promotions} /></Suspense>
    </aside>
    <section className="sr-hero" aria-labelledby="bl-hero-title">
      <div className="bl-wrap sr-hero-grid">
        <div className="sr-hero-copy">
          <p className="sr-eyebrow">קטלוג מותגים בעברית, לקונים בישראל</p>
          <h1 id="bl-hero-title">מותגים מוכרים. <mark>מחירים שנבדקו.</mark> קונים עם יותר מידע.</h1>
          <p className="sr-hero-lead">מגלים מוצרים של מותגים מוכרים, רואים מחירים בשקלים ובדיקות מחיר קודמות כשיש, ומעריכים מסי יבוא לישראל. לפני התשלום בודקים את המוכר, המשלוח והמחיר הסופי בקופה.</p>
          <form action="/search" className="sr-hero-search" role="search" aria-label="חיפוש בקטלוג">
            <Search size={20} aria-hidden="true"/>
            <input name="q" maxLength={80} placeholder="איזה מותג או מוצר מחפשים?" aria-label="חיפוש מותג או מוצר בקטלוג"/>
            <button type="submit">חיפוש</button>
          </form>
          <Suspense fallback={<div className="sr-quick sr-quick-loading" aria-hidden="true"/>}>
            <QuickBrandLinks data={data}/>
          </Suspense>
          <div className="bl-hero-cta">
            <Link className="bl-cta" href="/missions">כלי קנייה ומחשבונים <ArrowUpLeft size={17} aria-hidden="true"/></Link>
            <Link className="bl-cta is-ghost" href="/deals">גלו מוצרים</Link>
          </div>
        </div>
        <Suspense fallback={null}>
          <HeroBrandWall data={data}/>
        </Suspense>
      </div>
    </section>
    <Suspense fallback={<p className="bl-wrap bl-empty-note" role="status">טוען קטלוג מוצרים…</p>}>
      <HomeCatalog data={data} usdRate={usdRate}/>
    </Suspense>
    <section className="bl-wrap fp-calc fp-home-compare"><h2>מחפשים מטען למחשב ולטלפון?</h2><p>השוו מטעני USB-C בהספק 65W לפי מותג, מחיר ותנאים שצריך לבדוק לפני ההזמנה.</p><Link className="fp-btn" href="/compare/chargers-65w">השוואת מטעני 65W</Link></section>
    <section className="sr-how-band" aria-labelledby="bl-how-title">
      <div className="bl-wrap bl-how">
        <h2 id="bl-how-title">שלושה צעדים לקנייה עם יותר מידע</h2>
        <ol>
          <li><Search size={22} aria-hidden="true"/><strong>מוצאים מותג</strong><span>רק מוצרים שהמותג שלהם זוהה גם בשם וגם בחנות.</span></li>
          <li><Calculator size={22} aria-hidden="true"/><strong>רואים מחיר עם זמן בדיקה</strong><span>מחיר מדווח בשקלים עם זמן הבדיקה, ואומדן מסים לישראל.</span></li>
          <li><BadgeCheck size={22} aria-hidden="true"/><strong>קונים ב־AliExpress</strong><span>בודקים את המוכר, הדגם המדויק והמשלוח. המחיר הסופי נקבע בקופה.</span></li>
        </ol>
      </div>
    </section>
    <section className="bl-wrap bl-trust"><ShieldCheck size={20} aria-hidden="true"/><p>{BRAND.name} הוא אתר עצמאי להצגת מידע על מוצרים. זיהוי מותג אינו אימות מקוריות. בדקו את החנות, הביקורות, השילוח והמחיר בקופה לפני כל רכישה.</p><Link href="/disclosure">גילוי נאות <ArrowLeft size={15} aria-hidden="true"/></Link></section>
  </main></PublicShell>;
}
