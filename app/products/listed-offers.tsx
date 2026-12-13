import Link from "next/link";
import { ArrowUpLeft } from "lucide-react";
import { type CatalogItem } from "../../lib/aliexpress/catalog";
import { getStoredSnapshot, storeConfigured } from "../../lib/catalog-store/server";
import { comparisonType, listingBarcode, sameRetailUnit } from "../../lib/dealpilot/product-offers";
import { productDisplayTitle } from "../../lib/dealpilot/product-titles";
import { identifyListedBrand } from "../../lib/dealpilot/brands";
import { formatShekels } from "../../lib/dealpilot/urls";
import { type Offer, offerPriceView, safeOfferUrl } from "../../lib/providers/offers";
import { getOfferPage } from "../../lib/providers/server";
import ProductImage from "../product-image";
import "./purchase-check.css";

type Row = {
  id: string; title: string; provider: "KSP" | "AliExpress"; href: string;
  code: string | null; price: number | null; checkedAt: string | null; image: string | null;
};
type Props = { focal: Row; catalog?: CatalogItem[] };
const formatDate = new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeZone: "Asia/Jerusalem" });

export function kspListingRow(o: Offer): Row {
  const view = offerPriceView(o);
  return { id: o.external_id, title: o.name, provider: "KSP", href: "/products/ksp/" + o.external_id,
    code: listingBarcode(o.name, o.model), price: view.price, checkedAt: view.checkedAt, image: o.image_url };
}
export function aliListingRow(o: CatalogItem): Row {
  const amount = o.currency === "ILS" && o.price ? Number(o.price) : NaN;
  return { id: o.id, title: o.title, provider: "AliExpress", href: "/products/" + o.id,
    code: listingBarcode(o.title), price: amount > 0 && Number.isFinite(amount) ? amount : null,
    checkedAt: o.priceObservedAt ?? null, image: o.image };
}

function OfferLine({ row, focal = false }: { row: Row; focal?: boolean }) {
  return <li className="t-offer-line">
    <strong dir="ltr">{row.provider}</strong>
    <div><strong dir="ltr">{row.price !== null ? formatShekels(row.price) : "אין מחיר עדכני"}</strong>
      <small>{row.checkedAt && Number.isFinite(Date.parse(row.checkedAt)) ? <>עודכן <time dateTime={row.checkedAt}>{formatDate.format(Date.parse(row.checkedAt))}</time></> : "מועד עדכון לא זמין"}</small></div>
    {focal ? <span className="t-current-offer">ההצעה בעמוד</span> : <Link href={row.href} prefetch={false}>לפרטי ההצעה <ArrowUpLeft size={14} aria-hidden="true" /></Link>}
  </li>;
}

export async function ListedOffers({ focal, catalog }: Props) {
  const type = comparisonType(focal.title);
  const [localSimilar, localCode, stock] = await Promise.all([
    type ? getOfferPage({ q: type }, 12) : null,
    focal.provider === "AliExpress" && focal.code ? getOfferPage({ q: focal.code }, 12) : null,
    catalog ? Promise.resolve(catalog) : storeConfigured() && (type || focal.code)
      ? getStoredSnapshot().then((snapshot) => snapshot.items).catch(() => []) : Promise.resolve([]),
  ]);
  const ali = stock.filter((p) => p.id !== focal.id);
  const ksp = (localSimilar?.items ?? []).filter((o) => o.external_id !== focal.id && safeOfferUrl(o));
  const exact = !focal.code ? [] : focal.provider === "KSP"
    ? ali.map(aliListingRow).filter((p) => sameRetailUnit(focal, p)).slice(0, 3)
    : (localCode?.items ?? []).filter((o) => safeOfferUrl(o)).map(kspListingRow).filter((p) => sameRetailUnit(focal, p)).slice(0, 2);
  const exactKeys = new Set(exact.map((row) => row.provider + row.id));
  const abroadAlternatives = type ? ali.filter((p) => comparisonType(p.title) === type).slice(0, 9).map((p) => ({
    ...aliListingRow(p), label: productDisplayTitle(p.title, identifyListedBrand(p)?.name ?? null),
  })).filter((p) => !exactKeys.has(p.provider + p.id)) : [];
  const localAlternatives = ksp.filter((o) => comparisonType(o.name) === type).map((o) => ({
    ...kspListingRow(o), label: o.name.split(/\s+-\s+/)[0],
  })).filter((p) => !exactKeys.has(p.provider + p.id));
  const alternatives = [localAlternatives[0], abroadAlternatives[0], localAlternatives[1] ?? abroadAlternatives[1]].filter((x) => x !== undefined);
  return <section className="t-product-offers" id="catalog-offers" aria-labelledby="catalog-offers-heading">
    <div className="t-offers-heading">
      <h2 id="catalog-offers-heading">הצעות מהקטלוג</h2>
      <p>{exact.length ? "ההצעות חולקות ברקוד שמופיע בפרטי החנויות. המחיר כאן לפני משלוח וחיובים נוספים." : "לא מצאנו בקטלוג הצעה נוספת שאפשר לזהות כאותו דגם. המחיר כאן לפני משלוח וחיובים נוספים."}</p>
    </div>
    <ul className="t-offer-lines"><OfferLine row={focal} focal />{exact.map((row) => <OfferLine key={row.provider + row.id} row={row} />)}</ul>
    {alternatives.length > 0 && <div className="t-product-alternatives">
      <h3>אפשרויות דומות</h3>
      <p>אלו מוצרים מאותו סוג, לא הצעות לאותו דגם.</p>
      <ul>{alternatives.map((row) => <li key={row.provider + row.id}>
        <Link href={row.href} prefetch={false}>
          <div className="t-alt-image"><ProductImage src={row.image} alt="" width={80} height={80} /></div>
          <span><strong dir="auto">{row.label}</strong><small><bdi>{row.provider}</bdi>{row.price !== null && <> · <bdi>{formatShekels(row.price)}</bdi></>}</small></span>
        </Link>
      </li>)}</ul>
    </div>}
  </section>;
}
