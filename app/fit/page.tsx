import Link from "next/link";
import { PublicShell } from "../public-shell";
import { fitDevices, findAccessories, hasPartNumber, matchesAccessoryKind } from "../../lib/preflight/accessory-fit";
import { getCatalog } from "../../lib/aliexpress/catalog";
import { ProductCard } from "../product-card";
export const dynamic = "force-dynamic";
export const metadata = { title: "התאמת אביזרים לשואבים | תכל׳ס", robots: { index: false, follow: false } };
export default async function FitPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const selected = typeof sp.device === "string" ? sp.device : "";
  const devices = fitDevices();
  const device = devices.find(item => item.id === selected);
  const results = device ? findAccessories(device.brand, device.model) : [];
  const catalog = device ? await getCatalog() : null;
  return <PublicShell><main id="main" className="fp-wrap fp-section" dir="rtl">
    <div className="fp-page-title"><span className="fp-kicker">גרסת ניסוי</span><h1>מצאו אביזרים לפי דגם השואב</h1><p className="fp-lead">בחרו את הדגם המדויק. לפני הקנייה יש לוודא את מספר החלק והגרסה מול היצרן והמוכר.</p></div>
    <section className="fp-ap"><div className="fp-ap-screen">
      <form action="/fit" className="fp-ap-ask">
        <label htmlFor="fit-device">דגם השואב</label>
        <select id="fit-device" name="device" required defaultValue={device?.id ?? ""}><option value="" disabled>בחרו דגם</option>{devices.map(d => <option key={d.id} value={d.id}>{d.brand} {d.model}</option>)}</select>
        <button type="submit" className="fp-btn">מצאו אביזרים</button>
      </form>
      {selected && <section aria-label="תוצאות התאמה"><h2>{device ? device.brand + " " + device.model : "הדגם לא נמצא"}</h2>
        {!results.length && <p>אין מידע על הדגם הזה. לא ננחש התאמה.</p>}
        {results.map(result => { const candidates = result.partNumber ? (catalog?.items ?? []).filter(item => item.affiliateUrl && hasPartNumber(item.title, result.partNumber) && matchesAccessoryKind(item.title, result.search.split(' ').slice(-2).join(' '))).slice(0, 4) : []; return <article key={result.accessory}><h3>{result.accessory}</h3><p>נקודת התחלה לחיפוש בלבד. התאמה למוצר מסוים טרם אומתה.</p>{result.partNumber && <p>מספר חלק מקורי: <b dir="ltr">{result.partNumber}</b></p>}<p dir="ltr">{result.search}</p><a href={result.source} target="_blank" rel="noopener noreferrer">בדקו מול מקור היצרן</a><p><Link href={"/search?q=" + encodeURIComponent(result.search)}>חפשו בקטלוג תכל׳ס</Link></p>{candidates.length ? <><p>מועמדים לפי מספר חלק בכותרת. יש לבדוק גרסה ואותנטיות אצל המוכר.</p><div className="dp-grid">{candidates.map(item => <ProductCard key={item.id} item={item}/>)}</div></> : <p>{catalog?.available && !catalog.partial && !catalog.warming ? "לא נמצאו כרגע מועמדים לפי מספר חלק בקטלוג." : "אין כרגע תוצאות קטלוג מלאות לבדיקה."}</p>}</article>; })}
      </section>}
    </div></section><p><Link href="/autopilot">לכלי תכנון קנייה</Link></p>
  </main></PublicShell>;
}
