import { IsraelOffers } from "./israel-offers";
import { getOfferPage } from "../lib/providers/server";
import { OfferCard } from "./offer-card";
import { GUIDES } from "../lib/preflight/guides";
import { visibility } from "../lib/preflight/approvals";
import { MapPin, Globe, Eye, Scale, Wand2, BookOpen } from "lucide-react";
import { liveCategorySlugs } from "../lib/dealpilot/categories";
import { cache, Suspense } from "react";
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
import { LinkPending } from "./link-pending";
import HomeMarquee, { type MarqueeItem } from "./home-marquee";
import { thumbUrl } from "../lib/dealpilot/thumb";
import { techFirst } from "../lib/aliexpress/catalog-view";
import { BRAND } from "../lib/brand";
import { BrandSymbol, BrandSwoosh } from "./public-shell";
import ProductImage from "./product-image";
import { formatMoney } from "../lib/dealpilot/urls";
import { freshnessLabel } from "../lib/catalog-store/price-view";
import { productDisplayTitle } from "../lib/dealpilot/product-titles";
import { productsCount } from "../lib/dealpilot/copy";
import { buildBrandDirectory } from "../lib/dealpilot/brand-directory";
import { getOfferFacets } from "../lib/providers/server";
import { HomePromotions } from "./promotion-products";
import { PathThumbs } from "./path-thumbs";
import { HomeFit, HomeFitChips } from "./fit/home-fit";

const homeFacets = cache(() => getOfferFacets({}));

function imageOf(p: CatalogItem) { return p.image ?? null; }
// The home page asks for the brand of the same catalog item many times per render
// (category row, shelves, hero picks, collections): about 60,000 matcher calls for
// 1,300 products. Remember the answer per item object so each item is matched once.
const brandMemo = new WeakMap<CatalogItem, ReturnType<typeof identifyListedBrand>>();
function brandOf(p: CatalogItem) {
  if (brandMemo.has(p)) return brandMemo.get(p) ?? null;
  const b = identifyListedBrand(p);
  brandMemo.set(p, b);
  return b;
}

const groups = [
  { key: "tech", label: "אביזרי טכנולוגיה", sub: "מטענים, כבלים ומתאמים", icon: Laptop, brands: ["ugreen","baseus","anker","xiaomi"] },
  { key: "audio", label: "אוזניות ואודיו", sub: "מותגי סאונד מוכרים", icon: Headphones, brands: ["soundcore","qcy","edifier"] },
  { key: "charging", label: "טעינה חכמה", sub: "פתרונות למחשב ולנייד", icon: PlugZap, brands: ["anker","baseus","ugreen"] },
  { key: "car", label: "מצלמות רכב", sub: "מותגים מוכרים לדרך", icon: Camera, brands: ["70mai","viofo","ddpai"] },
  { key: "home", label: "בית חכם", sub: "בית מחובר ונוח יותר", icon: Home, brands: ["yeelight","reolink","xiaomi"] },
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

async function HomeCollections({ ranked, live }: {
  ranked: CatalogItem[];
  live: ReturnType<typeof liveCategorySlugs>;
}) {
  const imagesFor = (slugs: readonly string[]) =>
    ranked.filter(p => {const b = brandOf(p); return b && slugs.includes(b.slug) && imageOf(p);})
      .slice(0, 3).map(p => p.image!).filter(Boolean);
  const slides: PromoSlide[] = [];
  if (live.has("tech")) slides.push({key:"tech-brands",eyebrow:"מותגים שעושים את ההבדל",title:"טכנולוגיה עם שם מוכר.",subtitle:"מטענים, אביזרי מחשב ומוצרי סלולר של מותגים מזוהים מהקטלוג שלנו.",notice:"זהו אוסף מוצרים, לא מבצע עם הנחה מובטחת.",label:"גלו מותגי טכנולוגיה",href:"/categories/tech",external:false,tone:"midnight",images:["charger","cable","powerbank"].map(stageImg)});
  if (live.has("home")) slides.push({key:"smart-home",eyebrow:"חיים חכמים יותר",title:"מחדשים את הבית, חכם.",subtitle:"מוצרי בית חכם ומותגי ניקיון מוכרים, עם בדיקת עלות לפני הקנייה.",notice:"המחיר, המשלוח והזמינות הסופיים מוצגים בקופה.",label:"למותגים לבית",href:"/categories/home",external:false,tone:"emerald",images:["robot-vacuum","camera","smart-bulb"].map(stageImg)});
  // More slides from real catalog state. No discount or saving is ever claimed; counts come from the store.
  const ksp = await homeFacets();
  if (ksp.total > 0) {
    slides.push({key:"il",eyebrow:"קונים בישראל",title:"מוצרים מחנות בארץ, בלי לחכות למשלוח מרחוק.",subtitle:`${ksp.total.toLocaleString("he-IL")} מוצרים מ־KSP, עם סינון לפי קטגוריה, מותג ותקציב.`,notice:"המחיר, המשלוח והזמינות נקבעים בחנות.",label:"לקטלוג הישראלי",href:"/deals?market=il",external:false,tone:"ruby",images:["powerbank","charger","speaker"].map(stageImg),badge:"IL"});
    slides.push({key:"budget",eyebrow:"לפי תקציב",title:"יודעים כמה רוצים להוציא? מתחילים משם.",subtitle:"עד ₪100, ₪100–300, ₪300–1,000 או מעל. בלחיצה אחת.",notice:"זהו סינון לפי מחיר, לא הצעה מיוחדת.",label:"לסינון לפי תקציב",href:"/deals?market=il&max=100",external:false,tone:"festival",images:["earbuds","cable","smart-bulb"].map(stageImg),badge:"₪"});
  }
  if (ksp.sale > 0) slides.push({key:"sale",eyebrow:"מוצרים במבצע",title:"מוצרים שהמחיר שלהם ירד בחנות.",subtitle:`${ksp.sale.toLocaleString("he-IL")} מוצרים מסומנים במבצע כרגע בקטלוג הישראלי.`,notice:"המבצע והמחיר הקובע מוצגים בחנות.",label:"למוצרים במבצע",href:"/deals?market=il&sale=1",external:false,tone:"midnight",images:[],badge:"%"});
  slides.push({key:"brands",eyebrow:"קיר המותגים",title:"מה כל מותג מוכר? לוחצים ורואים.",subtitle:"מותגים מ־KSP ומ־AliExpress במקום אחד, עם סינון לפי קטגוריה.",notice:"לוגואים לזיהוי בלבד, ללא קשר או שיוך למותגים.",label:"לקיר המותגים",href:"/brands",external:false,tone:"emerald",images:["headphones","smartwatch","speaker"].map(stageImg),badge:"A–Z"});
  // Evergreen slide so the hero never renders empty (the dated 11.11 slide ended 2026-11-19
  // and left a blank hero whenever no category was live). Makes no offer or price claim.
  if (!slides.length) slides.push({key:"catalog",eyebrow:"קונים בישראל או מחו״ל",title:"מותגים שאתם מכירים. בודקים לפני שקונים.",subtitle:"מוצרים ממותגים מוכרים, עם מחיר מהספק, זמן הבדיקה שלו והערכת מס יבוא לישראל.",notice:"זהו אוסף מוצרים, לא מבצע. המחיר והמשלוח הסופיים מוצגים בקופה של AliExpress.",label:"לכל המוצרים",href:"/deals",external:false,tone:"midnight",images:["charger","cable","powerbank"].map(stageImg)});
  return <div className="bl-wrap dpb-hero-shell"><CampaignCarousel slides={slides}/></div>;
}

async function FeaturedProductGrid({ items, usdRate }: { items: CatalogItem[]; usdRate: HomeData["usdRate"] }) {
  const rate = await usdRate;
  return <div className="bl-grid">{items.map((p) => <ProductCard key={p.id} item={p} usdRate={rate}/>)}</div>;
}

async function HomeCatalog({ data, usdRate, middle }: { data: HomeCatalogData; usdRate: HomeData["usdRate"]; middle?: React.ReactNode }) {
  const [{ items, brandCounts, available, byCount }, facets] = await Promise.all([data, homeFacets()]);
  // The brand wall lists brands from both sources: the AliExpress catalog and KSP offers.
  const wall = buildBrandDirectory(brandCounts, facets.brand);
  // Technology first (owner decision 2026-12-06), best sellers first inside each group.
  const ranked = techFirst([...items].sort((a, b) => (b.orders ?? 0) - (a.orders ?? 0)));
  const featured = ranked.slice(0, 8);
  const live = liveCategorySlugs(items);

  // Moving strip: only brands with listed products, and the provider's best sellers.
  const logoItems: MarqueeItem[] = wall.map((b) => ({
    key: b.slug, href: "/brands/" + b.slug, label: b.name + " - " + b.total + " מוצרים",
    node: <BrandLogo slug={b.slug} name={b.name} />,
  }));
  const sellerItems: MarqueeItem[] = ranked.filter((p) => p.image && (p.orders ?? 0) > 0).slice(0, 12).map((p) => ({
    key: p.id, href: "/products/" + p.id,
    label: productDisplayTitle(p.title, brandOf(p)?.name ?? null) + " · " + (p.orders ?? 0).toLocaleString("he-IL") + " מכירות מדווחות לפי הספק",
    // eslint-disable-next-line @next/next/no-img-element
    node: <><img src={thumbUrl(p.image!)} alt="" width={64} height={64} loading="lazy" decoding="async" referrerPolicy="no-referrer" /><span><b>{(p.orders ?? 0).toLocaleString("he-IL")}</b> מכירות מדווחות</span></>,
  }));

  // Preserve rank within each shelf without rescanning the catalog per brand.
  const shelfItems = new Map<string, CatalogItem[]>();
  for (const item of ranked) {
    const slug = brandOf(item)?.slug;
    if (!slug) continue;
    const group = shelfItems.get(slug);
    if (!group) shelfItems.set(slug, [item]);
    else if (group.length < 4) group.push(item);
  }
  const shelves = byCount
    .map((b) => ({ brand: b, items: shelfItems.get(b.slug) ?? [] }))
    .filter((s) => s.items.length >= 2)
    .slice(0, 4);
  return <>
    <section className="bl-wrap tc-cats" aria-labelledby="sr-cats-title">
      <h2 id="sr-cats-title">מה בא לכם לקנות?</h2>
      <ul className="tc-cat-row">
      {groups.map((g)=>{
        const picks = ranked.filter(p => {const b=brandOf(p); return b && (g.brands as readonly string[]).includes(b.slug);});
        if (!picks.length) return null;
        const viaCategory = !(g.key === "audio" || g.key === "charging" || g.key === "vacuum");
        if (viaCategory && !live.has(g.key)) return null;
        const Icon = g.icon;
        const href = viaCategory ? "/categories/" + g.key : "/deals?q="+encodeURIComponent(g.brands[0]);
        return <li key={g.key}><Link className="tc-cat dpb-category" href={href}>
          <span className="tc-cat-icon" aria-hidden="true"><Icon size={24} strokeWidth={1.9}/></span>
          <span className="tc-cat-label">{g.label}</span>
        </Link></li>;
      })}
        <li><Link className="tc-cat dpb-category" href="/categories"><span className="tc-cat-icon" aria-hidden="true"><ArrowLeft size={24} strokeWidth={1.9}/></span><span className="tc-cat-label">כל הקטגוריות</span></Link></li>
      </ul>
    </section>
    {middle}
    <section className="bl-wrap bl-featured" id="products" aria-labelledby="bl-featured-title">
      <div className="bl-section-head"><div><h2 id="bl-featured-title">נבחרים מחו״ל</h2><p>מוצרי טכנולוגיה קודם, ובתוכם הנמכרים ביותר ב־AliExpress לפי נתוני הספק. זה לא דירוג איכות. לכל מוצר מצורפת הערכת מסי יבוא.</p></div><Link href="/deals" className="bl-more">לכל המוצרים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
      {featured.length ? (
        <Suspense fallback={<p className="bl-empty-note" role="status">טוען מוצרים…</p>}>
          <FeaturedProductGrid items={featured} usdRate={usdRate}/>
        </Suspense>
      ) : <div className="bl-empty-note">ממתינים למוצרים ממותגים שעברו בדיקה.</div>}
    </section>
    <section className="bl-wrap dpb-brands" aria-labelledby="dpb-brands-title">
      <div className="bl-section-head"><div><h2 id="dpb-brands-title">המותגים שאתם מכירים</h2><p>מותגים מחנויות בישראל (KSP) ומחו״ל (AliExpress). לוחצים על מותג ורואים את כל המוצרים שלו. מוכר מורשה ומקוריות טרם אומתו.</p></div><Link href="/brands" className="bl-more">לעמוד המותגים <ArrowUpLeft size={16} aria-hidden="true"/></Link></div>
      {wall.length ? <div className="dpb-logo-grid">{wall.slice(0,18).map(b =>
        <Link className="dpb-logo-tile" key={b.slug} href={"/brands/"+b.slug} aria-label={b.name + " - " + productsCount(b.total)}><BrandLogo slug={b.slug} name={b.name}/><small aria-hidden="true">{productsCount(b.total)}</small><LinkPending/></Link>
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


/** Real catalog photos for the hero panel: top sellers with images, one per brand. Never stock art. */
function heroPicks(items: CatalogItem[], n: number, skip = 0) {
  const seen = new Set<string>(); const out: CatalogItem[] = [];
  for (const p of techFirst([...items].sort((x, y) => (y.orders ?? 0) - (x.orders ?? 0)))) {
    const b = brandOf(p)?.slug ?? p.id;
    if (!p.image || seen.has(b)) continue;
    seen.add(b); out.push(p);
  }
  return out.slice(skip, skip + n);
}

/** Decorative generic product illustrations (AI-generated, unbranded; see docs/BRAND-ASSETS.md). Not listings: no links, no prices. */
const stageImg = (n: string) => `/media/products/${n}.webp`;

function HeroCollage() {
  const picks = ["earbuds", "headphones", "smartwatch", "speaker", "charger"];
  return <div className="tc-collage tc-stage" aria-hidden="true">
    {picks.map((n, i) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={n} className={"tc-stage-item is-" + i} src={stageImg(n)} alt="" width={450} height={450} loading={i === 1 ? "eager" : "lazy"} decoding="async"/>
    ))}
  </div>;
}

/** The two ways to buy. Pictures are real products from each market; the Israel path never promises stock. */
async function HeroPaths({ data }: { data: HomeCatalogData }) {
  const [{ items }, il] = await Promise.all([data, getOfferPage({}, 3)]);
  const offers = il.items;
  const abroadImgs = heroPicks(items, 3, 5).map((p) => p.image!);
  const ilImgs = offers.filter((o) => o.image_url).slice(0, 3).map((o) => o.image_url!);
  const card = (m: "il" | "abroad", provider: string, sub: string, imgs: string[], count: string | null) => {
    const Icon = m === "il" ? MapPin : Globe;
    return <Link href={"/deals?market=" + m} className={"tc-path2 is-" + m}>
      <span className="tc-path2-title"><Icon size={18} strokeWidth={2.4} aria-hidden="true"/>{m === "il" ? "קונים בישראל" : "קונים מחו״ל"}</span>
      <span className="tc-path2-media" aria-hidden="true">
        <PathThumbs srcs={imgs.map((src) => (m === "abroad" ? thumbUrl(src) : src))}
          placeholder={<span className="tc-path2-placeholder"><Icon size={44} strokeWidth={1.6}/></span>}/>
      </span>
      <strong dir="ltr">{provider}</strong>
      <span className="tc-path2-sub">{sub}</span>
      {count && <small>{count}</small>}
    </Link>;
  };
  return <nav className="bl-wrap tc-paths2" aria-label="איפה קונים">
    {card("il", "KSP", "מחירים ומוצרים מקומיים", ilImgs, il.total ? `${il.total.toLocaleString("he-IL")} מוצרים מ־KSP` : "מוצרים מחנויות בישראל")}
    {card("abroad", "AliExpress", "מבצעים ומציאות מחו״ל", abroadImgs, items.length ? `${items.length.toLocaleString("he-IL")} מוצרי מותגים · מחיר סופי בקופה` : "מחיר סופי בקופה")}
  </nav>;
}

/** Discounts from Israeli stores: only where KSP itself listed a higher previous price. */
async function IsraelDiscounts() {
  const { items } = await getOfferPage({ sale: true, sort: "discount" }, 4);
  if (!items.length) return null;
  return <div className="bl-grid tc-offer-grid tc-deals-grid">{items.map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement="home"/>)}</div>;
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
      <div className="bl-section-head"><div><h2 id="tc-hot-title">מבצעים חמים</h2><p>הנחות שמופיעות ב־KSP לפי המחיר הקודם שלה, ומבצעי AliExpress לקונים בישראל.</p></div><Link href="/promotions" className="bl-more">לכל המבצעים</Link></div>
      <Suspense fallback={null}><IsraelDiscounts/></Suspense>
      <div className="dp-promotion-home">
        {/* Below the fold now: no placeholder banner, so a streamed fallback never duplicates the real one. */}
        <Suspense fallback={null}><HomePromotions catalog={catalog} promotions={promotions} /></Suspense>
      </div>
    </section>
    <Suspense fallback={null}><IsraelOffers limit={8} placement="home" title="נבחרים בישראל"/></Suspense>
  </>;
  return <PublicShell><main id="main" className="dpb-main bl-home sr-home">
    <section className="bl-wrap tc-hero2" aria-labelledby="bl-hero-title">
      <div className="tc-hero-card">
        <div className="tc-hero-copy">
          <h1 id="bl-hero-title"><span>פחות לחפש.</span> <span className="tc-hero-hl t-swoosh-wrap">יותר לחסוך.<BrandSwoosh className="t-swoosh is-draw" /></span></h1>
          <p className="tc-hero-lead">{BRAND.promise} מוצרים בארץ ובחו״ל, עם המחיר מהחנות ומתי בדקנו אותו, ולקנייה מחו״ל גם הערכת מסי יבוא.</p>
          <p className="tc-hero-cta">
            <Link className="t-btn is-lime" href="/deals">{BRAND.cta}<ArrowLeft size={18} aria-hidden="true"/></Link>
            <Link className="t-btn is-ghost" href="/promotions">למבצעים</Link>
          </p>
        </div>
        <HeroCollage/>
      </div>
    </section>
    <Suspense fallback={<div className="bl-wrap tc-paths2" aria-hidden="true"/>}><HeroPaths data={data}/></Suspense>
    <HomeFit><Suspense fallback={null}><HomeFitChips/></Suspense></HomeFit>
    <Suspense fallback={<p className="bl-wrap bl-empty-note" role="status">טוען מוצרים…</p>}>
      <HomeCatalog data={data} usdRate={usdRate} middle={middle}/>
    </Suspense>
    <HomeTools/>
    <HomeGuides/>
    <section className="bl-wrap bl-trust"><ShieldCheck size={20} aria-hidden="true"/><p>{BRAND.name} הוא אתר עצמאי להשוואת מידע על מוצרים, ולא חנות. חלק מהקישורים הם קישורי שותפים: אם תקנו דרכם ייתכן שנקבל עמלה, בלי עלות נוספת לכם. זיהוי מותג אינו אימות מקוריות. המחיר, המלאי, המשלוח והאחריות נקבעים אצל החנות. <Link href="/disclosure">גילוי נאות</Link></p></section>
  </main></PublicShell>;
}
