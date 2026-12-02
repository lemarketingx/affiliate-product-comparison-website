import Link from "next/link";
import { notFound } from "next/navigation";
import { adminSession } from "../../lib/dealpilot/auth";
import { PublicShell } from "../public-shell";
import { fitDevices, findAccessories, hasPartNumber, matchesAccessoryKind } from "../../lib/preflight/accessory-fit";
import { getCatalog } from "../../lib/aliexpress/catalog";
import { ProductCard } from "../product-card";
import "./fit.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "התאמת אביזרים לשואבים | תכל׳ס", robots: { index: false, follow: false } };
export default async function FitPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
 // Keep the pilot private in production until verified purchase options are ready.
 if (process.env.VERCEL_ENV === "production" && !(await adminSession())) notFound();
 const sp = await searchParams;
 const selected = typeof sp.device === "string" ? sp.device : "";
 const devices = fitDevices();
 const brands = [...new Set(devices.map(d=>d.brand))];
 const device = devices.find(item => item.id === selected);
 const results = device ? findAccessories(device.brand, device.model) : [];
 const catalog = device ? await getCatalog() : null;
 return <PublicShell><main id="main" className="fit-page" dir="rtl">
 <nav className="bl-crumbs" aria-label="מיקום באתר"><Link href="/">בית</Link><span aria-hidden="true">/</span><Link href="/autopilot">כלי קנייה</Link><span aria-hidden="true">/</span><span>התאמת אביזרים</span></nav>
 <section className="fit-hero"><div><span className="fit-kicker">תכל׳ס FIT</span><h1>השואב שלכם.<br/>האביזרים הנכונים.</h1><p>מצאו את חלקי התחזוקה לפי הדגם המדויק, בדקו את מקור היצרן וחפשו אפשרויות רכישה בלי לנחש.</p></div>
 <form action="/fit#fit-results" className="fit-form"><h2>איזה שואב יש לכם?</h2><label htmlFor="fit-device">יצרן ודגם מדויק</label><select id="fit-device" name="device" required defaultValue={device?.id ?? ""}><option value="" disabled>בחרו את הדגם שלכם</option>{brands.map(brand=><optgroup key={brand} label={brand}>{devices.filter(d=>d.brand===brand).map(d=><option key={d.id} value={d.id}>{d.brand} {d.model}</option>)}</optgroup>)}</select><button type="submit" className="fit-submit">מצאו לי אביזרים ←</button><small>{devices.length} דגמים זמינים במאגר הניסוי · ללא הרשמה</small></form></section>
 <div className="fit-steps">{[["בוחרים דגם","לפי שם המכשיר המדויק"],["בודקים התאמה","מקור יצרן ומספר חלק כשקיים"],["קונים חכם","בודקים גרסה ומחיר אצל המוכר"]].map(([title,sub],i)=><div className="fit-step" key={title}><b>{i+1}</b><div><strong>{title}</strong><small>{sub}</small></div></div>)}</div>
 <section id="fit-results" aria-label="תוצאות התאמה">
 {device ? <><header className="fit-results-head"><h2 dir="auto">{device.brand} {device.model}</h2><span>{results.length} סוגי אביזרים במאגר</span></header><div className="fit-results">{results.map(result=>{
 const query=result.search.slice((device.brand+" "+device.model+" ").length);
 const candidates=result.partNumber?(catalog?.items??[]).filter(item=>item.affiliateUrl&&hasPartNumber(item.title,result.partNumber)&&matchesAccessoryKind(item.title,query)).slice(0,4):[];
 return <article className="fit-item" key={result.accessory}><header className="fit-item-head"><span className="fit-item-icon" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 8h8M8 12h8M8 16h5"/></svg></span><div><h3>{result.accessory}</h3>{result.partNumber&&<p>מספר חלק: <b className="fit-part" dir="ltr">{result.partNumber}</b></p>}</div></header>
 <div className="fit-status">{candidates.length?"נמצאו מועמדים לפי מספר חלק וסוג אביזר. יש לאמת את הגרסה אצל המוכר.":catalog?.available&&!catalog.partial&&!catalog.warming?"אין כרגע הצעת רכישה מזוהה בקטלוג עבור אביזר זה.":"אין כרגע נתוני קטלוג מלאים לבדיקה."}</div>
 <div className="fit-actions"><Link className="fit-primary" href={"/search?q="+encodeURIComponent(result.search)}>חיפוש בקטלוג</Link><a href={result.source} target="_blank" rel="noopener noreferrer">מקור היצרן ↗</a></div>
 {candidates.length>0&&<div className="bl-grid">{candidates.map(item=><ProductCard key={item.id} item={item}/>)}</div>}</article>})}</div></>:<div className="fit-empty"><h2>{selected?"לא זיהינו את הדגם":"בואו נמצא את האביזר הבא שלכם"}</h2><p>{selected?"בחרו דגם מהרשימה. לא ננחש התאמה.":"בחרו דגם למעלה כדי להציג מידע על אביזרי תחזוקה."}</p></div>}
 </section><p className="fit-foot">מידע על התאמה אינו אישור למוצר צד שלישי. בדקו תמיד את הגרסה המדויקת. <Link href="/autopilot">לכל כלי הקנייה</Link></p>
 </main></PublicShell>;
}
