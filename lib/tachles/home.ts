// HOME engine (pure): the user's own products, warranty, upkeep reminders and repurchase list.
// Local-first: personal data lives only in the visitor's browser (localStorage) until they export it.
// Nothing here is sent anywhere. Reminders are computed in the page, never emailed.

export const HOME_STORAGE_KEY = "tachles-home-v1";
export const ITEM_LIMIT = 100;
export const ROOMS = ["סלון", "מטבח", "חדר שינה", "חדר ילדים", "משרד", "חצר וגינה", "מרתף/מחסן", "רכב", "אחר"] as const;
export type Room = (typeof ROOMS)[number];

export type Upkeep = { id: string; label: string; everyDays: number; lastDoneAt: string | null; consumable: boolean };
export type HomeItem = {
  id: string; name: string; model: string; room: Room;
  purchasedAt: string | null; warrantyMonths: number | null; note: string;
  upkeep: Upkeep[]; catalogId: string | null; projectId: string | null; watchTarget: number | null;
};
export type HomeState = { v: 1; items: HomeItem[] };
export const EMPTY: HomeState = { v: 1, items: [] };

const DAY = 86_400_000;
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const cleanDate = (v: unknown) => (typeof v === "string" && isoDate.test(v) && Number.isFinite(Date.parse(v)) ? v : null);
const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n) : "");
const ID = /^[a-z0-9]{6,24}$/;
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function parseHome(raw: string | null): HomeState {
  try {
    const d: unknown = JSON.parse(raw ?? "null");
    if (!d || typeof d !== "object" || (d as HomeState).v !== 1 || !Array.isArray((d as HomeState).items)) return { ...EMPTY, items: [] };
    const seen = new Set<string>(); const items: HomeItem[] = [];
    for (const r of (d as HomeState).items.slice(0, ITEM_LIMIT) as Record<string, unknown>[]) {
      if (!r || typeof r.id !== "string" || !ID.test(r.id) || seen.has(r.id)) continue;
      const name = text(r.name, 100); if (!name) continue;
      seen.add(r.id);
      const wm = Number(r.warrantyMonths);
      const up = Array.isArray(r.upkeep) ? (r.upkeep as Record<string, unknown>[]).slice(0, 12).flatMap((u) => {
        const every = Number(u?.everyDays), label = text(u?.label, 80);
        return typeof u?.id === "string" && ID.test(u.id) && label && Number.isInteger(every) && every >= 1 && every <= 3650
          ? [{ id: u.id, label, everyDays: every, lastDoneAt: cleanDate(u.lastDoneAt), consumable: u.consumable === true }] : [];
      }) : [];
      const wt = Number(r.watchTarget);
      items.push({
        id: r.id, name, model: text(r.model, 60),
        room: (ROOMS as readonly string[]).includes(r.room as string) ? (r.room as Room) : "אחר",
        purchasedAt: cleanDate(r.purchasedAt),
        warrantyMonths: Number.isInteger(wm) && wm > 0 && wm <= 120 ? wm : null,
        note: text(r.note, 300), upkeep: up,
        catalogId: typeof r.catalogId === "string" && /^\d{4,24}$/.test(r.catalogId) ? r.catalogId : null,
        projectId: typeof r.projectId === "string" && /^[a-z0-9-]{2,40}$/.test(r.projectId) ? r.projectId : null,
        watchTarget: Number.isFinite(wt) && wt > 0 && wt <= 1_000_000 ? wt : null,
      });
    }
    return { v: 1, items };
  } catch { return { ...EMPTY, items: [] }; }
}
export const serializeHome = (s: HomeState) => JSON.stringify({ v: 1, items: s.items.slice(0, ITEM_LIMIT) });

export type WarrantyStatus = { status: "unknown" | "active" | "ending_soon" | "expired"; endsAt: string | null; daysLeft: number | null };
export function warranty(i: Pick<HomeItem, "purchasedAt" | "warrantyMonths">, now = Date.now()): WarrantyStatus {
  if (!i.purchasedAt || !i.warrantyMonths) return { status: "unknown", endsAt: null, daysLeft: null };
  const d = new Date(i.purchasedAt + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + i.warrantyMonths);
  const daysLeft = Math.ceil((d.getTime() - now) / DAY);
  return { status: daysLeft < 0 ? "expired" : daysLeft <= 60 ? "ending_soon" : "active", endsAt: d.toISOString().slice(0, 10), daysLeft };
}

export type Reminder = { itemId: string; itemName: string; upkeep: Upkeep; dueInDays: number | null; state: "overdue" | "soon" | "ok" | "never_done" };
/** Due dates need a last-done date or a purchase date; without either the reminder says so instead of guessing. */
export function reminders(items: readonly HomeItem[], now = Date.now()): Reminder[] {
  const out: Reminder[] = [];
  for (const it of items) for (const u of it.upkeep) {
    const base = u.lastDoneAt ?? it.purchasedAt;
    if (!base) { out.push({ itemId: it.id, itemName: it.name, upkeep: u, dueInDays: null, state: "never_done" }); continue; }
    const due = Date.parse(base + "T00:00:00Z") + u.everyDays * DAY;
    const dueInDays = Math.ceil((due - now) / DAY);
    out.push({ itemId: it.id, itemName: it.name, upkeep: u, dueInDays, state: dueInDays < 0 ? "overdue" : dueInDays <= 14 ? "soon" : "ok" });
  }
  const rank = { overdue: 0, soon: 1, never_done: 2, ok: 3 } as const;
  return out.sort((a, b) => rank[a.state] - rank[b.state] || (a.dueInDays ?? 9e9) - (b.dueInDays ?? 9e9));
}

/** Consumables that are due or have no date: the repurchase list. */
export const repurchaseList = (rs: readonly Reminder[]) => rs.filter((r) => r.upkeep.consumable && (r.state === "overdue" || r.state === "soon"));

export const checkLinkFor = (i: Pick<HomeItem, "name" | "model" | "catalogId">) =>
  i.catalogId ? "/check?id=" + i.catalogId : "/check?q=" + encodeURIComponent(`${i.name} ${i.model}`.trim().slice(0, 120));

export function groupByRoom(items: readonly HomeItem[]) {
  const m = new Map<Room, HomeItem[]>();
  for (const r of ROOMS) { const l = items.filter((i) => i.room === r); if (l.length) m.set(r, l); }
  return m;
}
