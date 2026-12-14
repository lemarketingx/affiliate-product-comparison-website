// Irrigation calculator (pure). Every number comes from the buyer's own measurement or from the
// package of the part they chose; the only constants are unit conversions. Results are minimums
// ("at least"), never a design: pressure, hose length and elevation change real flow.
export type EmitterGroup = { count: number; lph: number };

export const flowFromBucket = (liters: number, seconds: number): number | null =>
  liters > 0 && seconds > 0 && Number.isFinite(liters) && Number.isFinite(seconds) ? (liters / seconds) * 3600 : null;

export type IrrigationInput = { availableLph: number | null; emitters: EmitterGroup[]; rowLengthsM: number[] };
export type IrrigationResult = {
  demandLph: number; emitterCount: number; dripLineM: number;
  /** Fewest separate watering zones if the whole measured flow were usable. null without a flow measurement. */
  minZones: number | null;
  notes: string[];
};

const valid = (n: number) => Number.isFinite(n) && n > 0;

export function irrigationPlan(i: IrrigationInput): IrrigationResult {
  const em = i.emitters.filter((e) => valid(e.count) && valid(e.lph));
  const demandLph = em.reduce((a, e) => a + Math.floor(e.count) * e.lph, 0);
  const emitterCount = em.reduce((a, e) => a + Math.floor(e.count), 0);
  const dripLineM = i.rowLengthsM.filter(valid).reduce((a, n) => a + n, 0);
  const notes: string[] = [];
  let minZones: number | null = null;
  if (!valid(i.availableLph ?? NaN)) notes.push("מדדו את ספיקת הברז (מבחן הדלי) כדי לדעת כמה אזורי השקיה נדרשים.");
  else if (demandLph > 0) {
    minZones = Math.max(1, Math.ceil(demandLph / (i.availableLph as number)));
    notes.push("זה המינימום התיאורטי: לחץ נמוך, צינור ארוך או שיפוע יקטינו את הספיקה בפועל, ואז יידרשו יותר אזורים.");
  }
  if (!em.length) notes.push("הזינו כמה טפטפות או ממטרות מכל סוג, ואת הספיקה שרשומה על האריזה שלהן.");
  if (!dripLineM) notes.push("מדדו את אורך השורות בפועל כדי לדעת כמה צינור טפטוף לקנות.");
  return { demandLph, emitterCount, dripLineM, minZones, notes };
}
