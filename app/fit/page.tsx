import Link from "next/link";
import { PublicShell } from "../public-shell";
import { accessoryGroups, findAccessories } from "../../lib/preflight/accessory-fit";
export const metadata = { title: "התאמת אביזרים לשואבים | תכל׳ס", robots: { index: false, follow: false } };
export default async function FitPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const selected = typeof sp.device === "string" ? sp.device : "";
  const devices = accessoryGroups.flatMap(group => group.models.map(model => ({brand: group.brand, model, id: group.brand + ":" + model})));
  const device = devices.find(item => item.id === selected);
  const results = device ? findAccessories(device.brand, device.model) : [];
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
        {results.map(result => <article key={result.accessory}><h3>{result.accessory}</h3><p>נקודת התחלה לחיפוש בלבד. התאמה למוצר מסוים טרם אומתה.</p><p dir="ltr">{result.search}</p><a href={result.source} target="_blank" rel="noopener noreferrer">בדקו מול מקור היצרן</a><p><Link href={"/search?q=" + encodeURIComponent(result.search)}>חפשו בקטלוג תכל׳ס</Link></p></article>)}
      </section>}
    </div></section><p><Link href="/autopilot">לכלי תכנון קנייה</Link></p>
  </main></PublicShell>;
}
