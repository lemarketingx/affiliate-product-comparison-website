import { Illustration } from "./illustrations";
import Link from "next/link";
import { getOfferFacets, getOfferPage } from "../lib/providers/server";
import { OFFER_PAGE_SIZE, OFFER_SORTS, offerQueryHref, pageWindow, type OfferQuery } from "../lib/providers/catalog-query";
import { TC_CATEGORIES, tcCategory } from "../lib/providers/taxonomy";
import { OfferCard, OfferListingNote } from "./offer-card";
import SortSelect from "./sort-select";
import { ViewBeacon } from "./view-beacon";

/* "קונים בישראל": the whole KSP catalog, searched, filtered, sorted and paged in the database.
   Only one page (48 products) reaches the browser; every state is a shareable URL. */
export async function IsraelCatalog({ base, query, extra = {}, heading }: { base: string; query: OfferQuery; extra?: Record<string, string>; heading?: string }) {
  const [page, facets] = await Promise.all([getOfferPage(query), getOfferFacets(query)]);
  const pages = Math.max(1, Math.ceil(page.total / OFFER_PAGE_SIZE));
  const href = (over: Partial<OfferQuery>) => offerQueryHref(base, query, { page: 1, ...over }, extra);
  const cat = tcCategory(query.tc);
  const title = heading ?? (query.q ? `קונים בישראל: "${query.q}"` : cat ? `${cat.label} בישראל` : "קונים בישראל");
  const filtered = Boolean(query.q || query.tc || query.brand || query.min !== null || query.max !== null || query.sale);
  const from = page.total ? (query.page - 1) * OFFER_PAGE_SIZE + 1 : 0;
  const to = Math.min(page.total, query.page * OFFER_PAGE_SIZE);
  const brands = facets.brand.slice(0, 40);
  const active = [query.cat, query.brand, query.min !== null || query.max !== null ? "price" : null, query.sale ? "sale" : null, query.sort !== "relevance" ? "sort" : null].filter(Boolean).length;
  const more = active > 0;
  return (
    <section className="fp-section fp-wrap bl-catalog tc-il-listing" aria-labelledby="tc-il-title">
      <div className="fp-section-head"><div>
        <h1 id="tc-il-title" className="fp-catalog-title">{title}</h1>
      </div></div>

      <nav className="tc-chips" aria-label="קטגוריות בישראל">
        <Link href={href({ tc: null, cat: null })} aria-current={!query.tc ? "page" : undefined}>הכל</Link>
        {TC_CATEGORIES.filter((c) => (facets.tc[c.slug] ?? 0) > 0 || c.slug === query.tc).map((c) => (
          <Link key={c.slug} href={href({ tc: c.slug, cat: null })} aria-current={query.tc === c.slug ? "page" : undefined}>
            {c.short}<span className="tc-chip-n">{(facets.tc[c.slug] ?? 0).toLocaleString("he-IL")}</span>
          </Link>
        ))}
      </nav>

      <form className="tc-filters" action={base} method="get" role="search" aria-label="חיפוש וסינון מוצרים בישראל">
        {Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {query.tc && <input type="hidden" name="tc" value={query.tc} />}
        <div className="tc-f-row">
          <label className="tc-f-q"><span className="sr-only">חיפוש מוצר בישראל</span>
            <input type="search" name="q" defaultValue={query.q} maxLength={100} placeholder="חיפוש מוצר, מותג או דגם" enterKeyHint="search" /></label>
          <button type="submit" className="tc-f-go">חיפוש</button>
        </div>
        <details className="tc-f-more" open={more || undefined}>
          <summary>סינון ומיון{active ? <span className="tc-f-badge">{active}</span> : null}</summary>
          <div className="tc-f-grid">
            {query.tc && facets.cat.length > 1 && (
              <label><span>תת־קטגוריה</span>
                <select name="sub" defaultValue={query.cat ?? ""}>
                  <option value="">הכל ב{cat?.short}</option>
                  {facets.cat.map(([c, n]) => <option key={c} value={c}>{c} ({n.toLocaleString("he-IL")})</option>)}
                </select></label>
            )}
            <label><span>מותג</span>
              <select name="brand" defaultValue={query.brand ?? ""}>
                <option value="">כל המותגים</option>
                {query.brand && !brands.some(([b]) => b.toLowerCase() === query.brand!.toLowerCase()) && <option value={query.brand}>{query.brand}</option>}
                {brands.map(([b, n]) => <option key={b} value={b}>{b} ({n.toLocaleString("he-IL")})</option>)}
              </select></label>
            <fieldset className="tc-f-range"><legend>מחיר (₪)</legend>
              <input type="number" name="min" inputMode="numeric" min={0} step={1} defaultValue={query.min ?? ""} placeholder="מ־" aria-label="מחיר מינימלי בשקלים" />
              <input type="number" name="max" inputMode="numeric" min={0} step={1} defaultValue={query.max ?? ""} placeholder="עד" aria-label="מחיר מקסימלי בשקלים" />
            </fieldset>
            <nav className="tc-budget" aria-label="תקציב מהיר">
              {([["עד ₪100", null, 100], ["₪100–300", 100, 300], ["₪300–1,000", 300, 1000], ["₪1,000 ומעלה", 1000, null]] as const).map(([label, lo, hi]) => (
                <Link key={label} href={href({ min: lo, max: hi })} className="tc-budget-chip" aria-current={query.min === lo && query.max === hi ? "true" : undefined}>{label}</Link>
              ))}
            </nav>
            <label><span>מיון</span>
              <SortSelect name="sort" value={query.sort} options={OFFER_SORTS.map(([key, label]) => ({ key, label }))} /></label>
            <label className="tc-f-sale"><input type="checkbox" name="sale" value="1" defaultChecked={query.sale} /> רק מוצרים במבצע{facets.sale ? ` (${facets.sale.toLocaleString("he-IL")})` : ""}</label>
            <div className="tc-f-actions">
              <button type="submit" className="tc-f-apply">הצגת תוצאות</button>
              {filtered && <Link className="tc-f-clear" href={offerQueryHref(base, { ...query, q: "", tc: null, cat: null, brand: null, min: null, max: null, sale: false, sort: "relevance", page: 1 }, {}, extra)}>ניקוי הכל</Link>}
            </div>
          </div>
        </details>
      </form>

      <div className="tc-results-head">
        <p className="tc-count" aria-live="polite">
          {page.total ? <><strong>{page.total.toLocaleString("he-IL")}</strong> מוצרים{pages > 1 ? ` · ${from.toLocaleString("he-IL")}–${to.toLocaleString("he-IL")}` : ""}</> : "אין תוצאות"}
        </p>
        <OfferListingNote updatedMin={facets.price_updated_min} updatedMax={facets.price_updated_max} />
      </div>

      {page.items.length ? (
        <><div className="bl-grid tc-offer-grid">{page.items.map((o, i) => <OfferCard key={o.external_id} offer={o} placement="israel" eager={i < 4} />)}</div><ViewBeacon page="/go/ksp/israel" /></>
      ) : (
        <div className="tc-empty">
          <Illustration name="nomatch" />
          <h2>{filtered ? "לא מצאנו מוצרים בישראל שמתאימים לחיפוש הזה" : "עוד אין כאן מוצרים מחנויות בישראל"}</h2>
          <p>{filtered ? "נסו מילה אחרת, טווח מחירים רחב יותר או קטגוריה אחרת." : "אפשר לחפש את אותו מוצר מחו״ל ולראות הערכת מסי יבוא."}</p>
          <div className="tc-empty-actions">
            {filtered && <Link className="fp-btn" href={href({ q: "", tc: null, cat: null, brand: null, min: null, max: null, sale: false })}>כל המוצרים בישראל</Link>}
            <Link className="fp-btn fp-btn-ghost" href={"/deals?market=abroad" + (query.q ? "&q=" + encodeURIComponent(query.q) : "")}>קונים מחו״ל</Link>
          </div>
        </div>
      )}

      {pages > 1 && (
        <nav className="tc-pager" aria-label="עמודי תוצאות">
          {query.page > 1 ? <Link href={href({ page: query.page - 1 })} rel="prev">הקודם</Link> : <span aria-hidden="true" />}
          <ol>
            {pageWindow(query.page, pages).map((p, i) => p === "…"
              ? <li key={"gap" + i} aria-hidden="true">…</li>
              : <li key={p}><Link href={href({ page: p })} aria-current={p === query.page ? "page" : undefined} aria-label={`עמוד ${p}`}>{p}</Link></li>)}
          </ol>
          {query.page < pages ? <Link href={href({ page: query.page + 1 })} rel="next">הבא</Link> : <span aria-hidden="true" />}
        </nav>
      )}
    </section>
  );
}
