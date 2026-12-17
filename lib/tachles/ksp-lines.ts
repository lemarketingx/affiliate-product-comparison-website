// PROJECT ↔ KSP: deterministic Hebrew queries and name filters per plan component (key "<typeId>:<itemId>").
// A KSP offer is shown on a line only when its NAME names the component (spec = seller_stated, compat = unknown), and
// its stored price is shown with the update time, never as verified (CLAUDE.md, KSP price policy). Components with no
// precise, tested rule have no entry: nothing is matched by similarity. Counts: read-only check on production 2026-12-14.
import type { Offer as KspOffer } from "../providers/offers.ts";
import { UNVERIFIED, type Offer } from "./basket.ts";

type Rule = { q: string; must: RegExp[]; mustNot?: RegExp[] };
const W = (s: string) => new RegExp("(?:^|[\\s,/(-])(?:" + s + ")(?=$|[\\s,/)-])", "i"); // Hebrew-safe word boundary

const SD: Rule = { q: "כרטיס זיכרון", must: [/(כרטיס זיכרון|micro\s*-?\s*sd)/i], mustNot: [/(מצלמה|קורא כרטיסים|טלפון|סמארטפון)/] };
export const KSP_LINE_RULES: Record<string, Rule> = {
  "security-recorder:hdd": { q: "דיסק קשיח", must: [/דיסק קשיח/], mustNot: [/(מארז|נייד|חיצוני|ssd)/i] },
  "security-recorder:poe-or-psu": { q: "poe", must: [W("poe")], mustNot: [/(מצלמה|camera)/i] },
  "security-recorder:cables": { q: "כבל רשת", must: [/(כבל רשת|cat\s*-?\s*[56])/i], mustNot: [/(מתאם|usb)/i] },
  "security-recorder:ups": { q: "ups", must: [W("ups")] },
  "wireless-camera:sd": SD,
  "dashcam:sd": SD,
  "garden-irrigation:timer": { q: "השקיה", must: [/(טיימר|בקר)/, /(השקיה|גינה)/], mustNot: [/אקדח/] },
  "garden-irrigation:pipe": { q: "השקיה", must: [/השקיה/, /(צינור|טפטוף|טפטפת)/] },
  "garden-irrigation:filter": { q: "מסנן", must: [/מסנן/, /(השקיה|גינה)/] },
  "gaming-setup:monitor": { q: "מסך גיימינג", must: [/מסך גיימינג/] },
  "gaming-setup:keyboard": { q: "מקלדת", must: [/מקלדת/, /(גיימינג|מכנית)/] },
  "gaming-setup:mouse": { q: "עכבר", must: [/עכבר/, /גיימינג/], mustNot: [/(פד|משטח)/] },
  "gaming-setup:headset": { q: "אוזניות גיימינג", must: [/אוזניות גיימינג/] },
  "gaming-setup:chair": { q: "כיסא גיימינג", must: [/כיסא גיימינג/], mustNot: [/(כרית|מעמד)/] },
  "home-workstation:dock": { q: "תחנת עגינה", must: [/תחנת עגינה/] },
  "home-workstation:webcam": { q: "מצלמת רשת", must: [/מצלמת רשת/] },
  "home-workstation:stand": { q: "מעמד", must: [/מעמד/, /(מסך|לפטופ|מחשב נייד)/], mustNot: [/(כיסוי|טלפון)/] },
  "printers:printer": { q: "מדפסת", must: [/מדפסת/], mustNot: [/(דיו|טונר|ראש|מחסנית|נייר|מדבקות)/] },
  "printers:supplies": { q: "טונר", must: [W("טונר|דיו|מחסנית"), /(מדפס|מחסנית)/], mustNot: [/(פנים|עור|שיער|קרם)/] },
  "moving-home:boxes": { q: "קרטון", must: [/קרטון/, /(אריזה|העברת|מעבר|ארגז)/] },
  "moving-home:protect": { q: "ניילון", must: [/(ניילון בועות|בועות אוויר)/] },
  "hand-tools:driver": { q: "מברג", must: [/מברג/], mustNot: [/(ביט|ביטים)/] },
  "hand-tools:bits": { q: "מברג", must: [/(ביט|ביטים)/] },
  "hand-tools:level": { q: "פלס", must: [W("פלס|פלס (?:לייזר|מים|בועה)")] },
  "robot-vacuum:brushes": { q: "מברשת", must: [/מברשת/, /(רובוטי|רובוט שואב|roborock|dreame|xiaomi|רובורוק|דרים|שיאומי)/i] },
  "home-workstation:inputs": { q: "סט מקלדת ועכבר", must: [/סט מקלדת ועכבר/] },
  "gaming-setup:cable": { q: "כבל hdmi", must: [/^כבל/, /(hdmi|displayport)/i], mustNot: [/(מתאם|מפצל|מתג|תחנת|hub|מטען)/i] },
  "car-accessories:charger": { q: "מטען לרכב", must: [/^מטען/, /לרכב/], mustNot: [/(אלחוטי|מגנטי|מעמד|תא מטען|קפיצה|סוללת)/] },
  "car-accessories:holder": { q: "מעמד לרכב", must: [/^מעמד/, /(לרכב|ברכב|הרכב)/], mustNot: [/(מטען|תא מטען)/] },
  "robot-vacuum:robot": { q: "שואב אבק רובוטי", must: [/^שואב אבק (?:שוטף )?רובוטי/], mustNot: [/(קפסול|מודול|נוזל|ערכת|אביזר|מברשת|פילטר|מסנן|שקית|מטלית|מיכל|סוללה|תחנת|חלפים)/] },
  "robot-vacuum:filters": { q: "פילטר לשואב רובוטי", must: [/(פילטר|מסנן)/, /רובוטי/] },
  "smart-home:hub": { q: "רכזת חכמה", must: [/^רכזת חכמה/], mustNot: [/(מנעול|באנדל|קודן)/] },
  "charger:cable": { q: "כבל usb", must: [/כבל/, /usb/i], mustNot: [/(מתאם|מפצל|hdmi)/i] },
};

export const kspRuleKey = (typeId: string, itemId: string) => typeId + ":" + itemId;

export function matchKspOffers(typeId: string, itemId: string, candidates: readonly KspOffer[], max = 3): KspOffer[] {
  const r = KSP_LINE_RULES[kspRuleKey(typeId, itemId)];
  if (!r) return [];
  return candidates.filter((o) => o.provider === "ksp" && o.affiliate_url && r.must.every((x) => x.test(o.name)) && !(r.mustNot ?? []).some((x) => x.test(o.name))).slice(0, max);
}

/** KSP offers are not hidden by price age (owner decision); the Builder shows the update time and a "may have changed" note. */
export function kspToOffer(o: KspOffer): Offer {
  const price = o.price === null ? null : Number(o.price);
  return {
    id: "ksp-" + o.external_id, provider: "ksp", title: o.name,
    price: price !== null && Number.isFinite(price) && price > 0 ? price : null,
    currency: o.currency, observedAt: o.observed_at, noExpiry: true,
    verification: { ...UNVERIFIED, spec: "seller_stated" },
  };
}
