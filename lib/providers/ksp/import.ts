import { detectBrand as detectFromName, normalizeBrand } from "../brands.ts";
import { hebrewGershayim, looksTruncated } from "../text.ts";
// KSP manual import: pure, framework-free (unit tested). Turns a pasted table from the KSP
// affiliate panel, a CSV export or a JSON array into validated offer drafts. Nothing here
// fetches anything: no scraping, no undocumented endpoints, no image URLs built from file names.

export const KSP_AFFILIATE_ID = "22461";
export const KSP_MAX_ROWS = 500; // rows per request (server-side limit, unchanged)
export const KSP_MAX_FILE_ROWS = 5000; // rows per file: the admin screen splits it into requests of up to KSP_MAX_ROWS
export const KSP_MAX_FILE_BYTES = 8_000_000;
export const KSP_CHUNK_BYTES = 900_000;
export const KSP_MAX_INPUT_BYTES = 1_000_000;

export type KspOfferInput = {
  external_id: string; // UIN
  sku: string | null;
  name: string;
  brand: string | null;
  model: string | null;
  category: string | null;
  price: number | null; // what the shopper pays now (sale price if there is one)
  list_price: number | null; // previous/regular price, only when a sale price exists in the same row
  commission_percent: number | null;
  commission_amount: number | null;
  affiliate_url: string;
  image_url: string | null;
  description: string | null;
  observed_at: string | null;
  verified_at: string | null;
};
export type ImportIssue = { row: number; field: string; message: string };
export type ImportResult = {
  items: KspOfferInput[];
  errors: ImportIssue[];
  warnings: ImportIssue[];
  duplicates: string[];
  rowsRead: number;
};

/** Brands the pilot prefers; detection is a whole-word match, so "Dreamer" is not Dreame. */
export { KNOWN_BRANDS as PREFERRED_BRANDS } from "../brands.ts";

type Field = keyof KspOfferInput | "regular_price" | "sale_price" | "uin" | "ignore";
const ALIASES: Record<string, Field> = {};
const alias = (field: Field, ...names: string[]) => names.forEach((n) => (ALIASES[headerKey(n)] = field));
alias("name", "name", "שם", "שם מוצר", "שם המוצר", "מוצר", "product", "product name");
alias("brand", "brand", "מותג");
alias("model", "model", "דגם");
alias("sku", "sku", 'מק"ט', "מק״ט", "מקט", 'מק"ט ksp', "ksp sku");
alias("uin", "uin", "מזהה", "מזהה uin", "item", "item id");
alias("category", "category", "קטגוריה", "cat", "catname");
alias("regular_price", "price", "regular_price", "regular price", "מחיר", "מחיר רגיל", "מחיר מחירון");
alias("sale_price", "sale_price", "sale price", "מחיר מבצע", "מחיר אחרי הנחה");
alias("ignore", "discount", "הנחה", "אחוז הנחה", "% הנחה");
alias("commission_percent", "commission_percent", "commission %", "אחוז עמלה", "עמלה %", "% עמלה");
alias("commission_amount", "commission", "commission_amount", "עמלה", "עמלה משוערת", 'עמלה בש"ח', "עמלה בשקלים", "עמלה משוערת בשקלים");
alias("affiliate_url", "url", "affiliate_url", "link", "קישור", "קישור שותפים", "לינק");
alias("image_url", "image", "image_url", "תמונה", "קובץ תמונה");
alias("description", "description", "תיאור");
alias("observed_at", "observed_at", "מועד תצפית", "נצפה ב");
alias("verified_at", "verified_at", "מועד אימות", "אומת ב");

function headerKey(h: string) {
  return h.replace(/[‎‏﻿]/g, "").replace(/[״"]/g, '"').trim().toLowerCase().replace(/\s+/g, " ");
}

/** Remove markup, control characters and spreadsheet-formula prefixes from a text cell. */
export function cleanText(raw: unknown, max: number): { value: string | null; neutralized: boolean } {
  if (raw === null || raw === undefined) return { value: null, neutralized: false };
  let s = String(raw)
    .replace(/<[^>]*>/g, " ")
    .replace(/&(lt|gt|amp|quot|#39|nbsp);/g, " ")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  let neutralized = false;
  while (/^[=+@\t\r|]/.test(s) || /^-(?=[^\d\s])/.test(s)) {
    s = s.slice(1).trimStart();
    neutralized = true;
  }
  if (!s) return { value: null, neutralized };
  return { value: s.slice(0, max), neutralized };
}

/** "₪1,299.90" / "1299.9" / "1 299" → 1299.9; anything else → null. */
export function parsePrice(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : null;
  const s = String(raw).replace(/[₪\s]|ש"ח|ש״ח|nis|ils/gi, "").replace(/,(?=\d{3}(\D|$))/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n < 10_000_000 ? Math.round(n * 100) / 100 : null;
}

function parsePercent(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(String(raw).replace(/[%\s]/g, ""));
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

/** ISO date/time or DD/MM/YYYY [HH:MM]; Israel time when no zone is given. */
export function parseDate(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const s = String(raw).trim();
  const il = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  const iso = il
    ? `${il[3]}-${il[2].padStart(2, "0")}-${il[1].padStart(2, "0")}T${(il[4] ?? "12").padStart(2, "0")}:${il[5] ?? "00"}:00+02:00`
    : s;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Only the KSP affiliate link format, for this affiliate id. Returns the UIN in the link. */
export function validateAffiliateUrl(raw: unknown, affiliateId = KSP_AFFILIATE_ID): { url: string; uin: string } | null {
  if (typeof raw !== "string") return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !/^(www\.)?ksp\.co\.il$/.test(u.hostname) || u.username || u.password || u.port) return null;
  const m = u.pathname.match(/^\/appkey\/(\d+)\/item\/(\d{4,12})\/?$/);
  if (!m || m[1] !== affiliateId) return null;
  return { url: `https://ksp.co.il/appkey/${m[1]}/item/${m[2]}`, uin: m[2] };
}

/** Absolute https image on a KSP host only. A bare file name is never turned into a URL. */
export function validateImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || !/(^|\.)ksp\.co\.il$/.test(u.hostname) || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** The provider's brand when given (spelled as in the curated list), else detected from the name. */
export function detectBrand(name: string, given: string | null): string | null {
  return normalizeBrand(given) ?? detectFromName(name);
}

/** RFC 4180-style parser; delimiter is tab (pasted table), semicolon or comma, read from the header line. */
export function parseDelimited(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const delim = first.includes("\t") ? "\t" : (first.split(";").length > first.split(",").length ? ";" : ",");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      // A quote that does not end the field (מ"ל inside a quoted name from a non-escaping export) is kept as text.
      else if (c === '"' && !(i + 1 >= text.length || text[i + 1] === delim || text[i + 1] === "\n" || text[i + 1] === "\r")) cell += c;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

function toRecords(text: string): { records: Record<string, unknown>[]; error?: string } {
  const trimmed = text.trim();
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const data = JSON.parse(trimmed);
      const arr = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : null;
      if (!arr) return { records: [], error: "JSON must be an array of products (or {\"items\": [...]})." };
      return { records: arr.filter((x: unknown) => typeof x === "object" && x !== null) };
    } catch {
      return { records: [], error: "JSON לא תקין." };
    }
  }
  const rows = parseDelimited(text);
  if (rows.length < 2) return { records: [], error: "נדרשת שורת כותרות ולפחות שורת מוצר אחת." };
  const headers = rows[0];
  return { records: rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""]))) };
}

export function parseKspImport(text: string, options: { now?: Date; verifiedNow?: boolean; affiliateId?: string} = {}): ImportResult {
  const out: ImportResult = { items: [], errors: [], warnings: [], duplicates: [], rowsRead: 0 };
  if (new TextEncoder().encode(text).length > KSP_MAX_INPUT_BYTES) {
    out.errors.push({ row: 0, field: "file", message: "הקובץ גדול מ־1MB. פצלו לכמה ייבואים." });
    return out;
  }
  const { records, error } = toRecords(text);
  if (error) {
    out.errors.push({ row: 0, field: "file", message: error });
    return out;
  }
  if (records.length > KSP_MAX_ROWS) {
    out.errors.push({ row: 0, field: "file", message: `עד ${KSP_MAX_ROWS} מוצרים בייבוא אחד.` });
    return out;
  }
  const now = (options.now ?? new Date()).toISOString();
  const seen = new Set<string>();
  records.forEach((rec, index) => {
    const rowNo = typeof rec.__row === "number" ? rec.__row : index + 2;
    out.rowsRead++;
    const v: Partial<Record<Field, unknown>> = {};
    for (const [k, val] of Object.entries(rec)) {
      const f = ALIASES[headerKey(k)];
      if (f && f !== "ignore" && v[f] === undefined) v[f] = typeof val === "string" ? val.trim() : val;
    }
    const issue = (field: string, message: string) => out.errors.push({ row: rowNo, field, message });
    const warn = (field: string, message: string) => out.warnings.push({ row: rowNo, field, message });
    const text = (f: Field, max: number) => {
      const c = cleanText(v[f], max);
      if (c.neutralized) warn(String(f), "הוסרו תווי נוסחה או תגיות מתחילת הערך.");
      return c.value;
    };

    const link = validateAffiliateUrl(v.affiliate_url, options.affiliateId);
    const uinRaw = v.uin === undefined || v.uin === "" ? link?.uin ?? "" : String(v.uin).trim();
    if (!/^\d{4,12}$/.test(uinRaw)) return issue("uin", "חסר מזהה UIN תקין (4–12 ספרות).");
    if (!link) return issue("affiliate_url", `קישור השותפים חייב להיות בפורמט https://ksp.co.il/appkey/${options.affiliateId ?? KSP_AFFILIATE_ID}/item/<UIN>.`);
    if (link.uin !== uinRaw) return issue("affiliate_url", `הקישור מוביל למוצר ${link.uin} ולא ל־${uinRaw}.`);
    if (seen.has(uinRaw)) {
      out.duplicates.push(uinRaw);
      return warn("uin", "UIN כפול בקובץ; נשמרה השורה הראשונה.");
    }
    const rawName = text("name", 200);
    const name = rawName ? hebrewGershayim(rawName) : rawName;
    if (!name || name.length < 2) return issue("name", "חסר שם מוצר.");
    if (looksTruncated(name)) warn("name", "השם נראה קטוע אחרי מספר ויחידה (למשל \"50 מ\"), כנראה בגלל גרשיים בקובץ המקור. המוצר יישמר כטיוטה עד ייבוא עם שם מלא.");

    const regular = parsePrice(v.regular_price);
    const sale = parsePrice(v.sale_price);
    if (v.regular_price && regular === null) warn("price", "מחיר רגיל לא מזוהה; לא נשמר.");
    if (v.sale_price && sale === null) warn("sale_price", "מחיר מבצע לא מזוהה; לא נשמר.");
    const price = sale ?? regular;
    let listPrice = sale !== null && regular !== null && regular > sale ? regular : null;
    if (sale !== null && regular !== null && regular < sale) {
      warn("sale_price", "מחיר המבצע גבוה מהמחיר הרגיל; לא תוצג הנחה.");
      listPrice = null;
    }
    if (price === null) warn("price", "אין מחיר: המוצר יישמר כטיוטה ולא יפורסם עד שיוזן מחיר מאומת.");

    const imageRaw = typeof v.image_url === "string" ? v.image_url.trim() : "";
    const image = validateImageUrl(imageRaw);
    if (imageRaw && !image) warn("image_url", "התמונה אינה כתובת https מלאה של KSP; לא נבנתה כתובת מתוך שם קובץ.");

    const sku = text("sku", 40);
    const skuOk = sku && /^[A-Za-z0-9._/-]{1,40}$/.test(sku) ? sku : null;
    if (sku && !skuOk) warn("sku", "מק\"ט במבנה לא צפוי; לא נשמר.");
    const brandGiven = text("brand", 60);
    const observed = parseDate(v.observed_at) ?? now;
    const verified = parseDate(v.verified_at) ?? (options.verifiedNow && price !== null ? now : null);

    seen.add(uinRaw);
    out.items.push({
      external_id: uinRaw,
      sku: skuOk,
      name,
      brand: detectBrand(name, brandGiven),
      model: text("model", 80),
      category: text("category", 80),
      price,
      list_price: price === null ? null : listPrice,
      commission_percent: parsePercent(v.commission_percent),
      commission_amount: parsePrice(v.commission_amount),
      affiliate_url: link.url,
      image_url: image,
      description: text("description", 2000),
      observed_at: price === null ? null : observed,
      verified_at: verified,
    });
  });
  return out;
}

export const KSP_TEMPLATE_HEADERS = ["uin", "sku", "name", "brand", "model", "category", "price", "sale_price", "commission_percent", "commission", "url", "image", "description", "observed_at", "verified_at"] as const;

/** Spreadsheet-safe CSV cell (prefixes formula-like values with an apostrophe). */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function kspTemplateCsv(): string {
  const example = ["511966", "", "Xiaomi Robot Vacuum 6 Max", "Xiaomi", "6 Max", "שואבים רובוטיים", "", "", "", "", "https://ksp.co.il/appkey/22461/item/511966", "", "", "", ""];
  return [KSP_TEMPLATE_HEADERS.join(","), example.map(csvCell).join(",")].join("\n") + "\n";
}

// ---- Bulk price update: UIN + price (+ sale price). Nothing else is read or changed. ----
export type KspPriceUpdate = { external_id: string; price: number; list_price: number | null; observed_at: string; verified_at: string | null };

function recordsOf(text: string) {
  return toRecords(text);
}
function pick(rec: Record<string, unknown>) {
  const v: Partial<Record<Field, unknown>> = {};
  for (const [k, val] of Object.entries(rec)) {
    const f = ALIASES[headerKey(k)];
    if (f && f !== "ignore" && v[f] === undefined) v[f] = typeof val === "string" ? val.trim() : val;
  }
  return v;
}

export function parseKspPriceUpdate(text: string, options: { now?: Date; verifiedNow?: boolean } = {}) {
  const out = { items: [] as KspPriceUpdate[], errors: [] as ImportIssue[], warnings: [] as ImportIssue[], duplicates: [] as string[], rowsRead: 0 };
  if (new TextEncoder().encode(text).length > KSP_MAX_INPUT_BYTES) { out.errors.push({ row: 0, field: "file", message: "הקובץ גדול מ־1MB." }); return out; }
  const { records, error } = recordsOf(text);
  if (error) { out.errors.push({ row: 0, field: "file", message: error }); return out; }
  if (records.length > KSP_MAX_ROWS) { out.errors.push({ row: 0, field: "file", message: `עד ${KSP_MAX_ROWS} שורות בעדכון אחד.` }); return out; }
  const now = (options.now ?? new Date()).toISOString();
  const seen = new Set<string>();
  records.forEach((rec, i) => {
    const row = typeof rec.__row === "number" ? rec.__row : i + 2; out.rowsRead++;
    const v = pick(rec);
    const link = validateAffiliateUrl(v.affiliate_url);
    const uin = v.uin !== undefined && v.uin !== "" ? String(v.uin).trim() : link?.uin ?? "";
    if (!/^\d{4,12}$/.test(uin)) return out.errors.push({ row, field: "uin", message: "חסר UIN תקין (4–12 ספרות)." });
    if (v.affiliate_url && (!link || link.uin !== uin)) return out.errors.push({ row, field: "affiliate_url", message: "הקישור אינו קישור השותפים של אותו UIN." });
    if (seen.has(uin)) { out.duplicates.push(uin); return out.warnings.push({ row, field: "uin", message: "UIN כפול; נשמרה השורה הראשונה." }); }
    const regular = parsePrice(v.regular_price), sale = parsePrice(v.sale_price);
    const price = sale ?? regular;
    if (price === null) return out.errors.push({ row, field: "price", message: "חסר מחיר תקין." });
    seen.add(uin);
    out.items.push({ external_id: uin, price, list_price: sale !== null && regular !== null && regular > sale ? regular : null,
      observed_at: parseDate(v.observed_at) ?? now, verified_at: parseDate(v.verified_at) ?? (options.verifiedNow ? now : null) });
  });
  return out;
}

// ---- Official KSP order/commission report (CSV export or pasted table). ----
export type KspReportRow = { order_id: string; ordered_at: string | null; status: "pending" | "paid" | "canceled"; commission: number | null; order_amount: number | null; tracking_param: string | null; item_name: string | null };

const REPORT_ALIASES: Record<string, keyof KspReportRow | "ignore"> = {};
const ralias = (f: keyof KspReportRow, ...names: string[]) => names.forEach((n) => (REPORT_ALIASES[headerKey(n)] = f));
ralias("order_id", "order_id", "order id", "order", "id", "מספר הזמנה", "הזמנה", "מזהה הזמנה");
ralias("ordered_at", "date", "ordered_at", "purchase_time", "purchase time", "timestamp", "created_at", "תאריך", "תאריך הזמנה", "זמן רכישה", "מועד רכישה");
ralias("status", "status", "payment_status", "payment status", "סטטוס", "סטטוס תשלום", "מצב");
ralias("commission", "commission", "commission_amount", "עמלה", "סכום עמלה", "עמלה בש\"ח");
ralias("order_amount", "amount", "total", "order_amount", "sum", "סכום", "סכום הזמנה", "סה\"כ");
ralias("tracking_param", "param", "tracking", "tracking_param", "פרמטר", "פרמטר מעקב");
ralias("item_name", "item", "item_name", "items", "product", "name", "פריט", "מוצר", "שם מוצר");

const STATUS_MAP: Record<string, KspReportRow["status"]> = {
  pending: "pending", "ממתין": "pending", "ממתינה": "pending", "בהמתנה": "pending", "ממתין לתשלום": "pending",
  paid: "paid", "שולם": "paid", "שולמה": "paid", "שולם לשותף": "paid",
  canceled: "canceled", cancelled: "canceled", "בוטל": "canceled", "בוטלה": "canceled", "מבוטל": "canceled",
};

export function parseKspReport(text: string) {
  const out = { items: [] as KspReportRow[], errors: [] as ImportIssue[], warnings: [] as ImportIssue[], duplicates: [] as string[], rowsRead: 0 };
  if (new TextEncoder().encode(text).length > KSP_MAX_INPUT_BYTES) { out.errors.push({ row: 0, field: "file", message: "הקובץ גדול מ־1MB." }); return out; }
  const { records, error } = recordsOf(text);
  if (error) { out.errors.push({ row: 0, field: "file", message: error }); return out; }
  if (records.length > 2000) { out.errors.push({ row: 0, field: "file", message: "עד 2000 הזמנות בייבוא אחד." }); return out; }
  const seen = new Set<string>();
  records.forEach((rec, i) => {
    const row = i + 2; out.rowsRead++;
    const v: Partial<Record<keyof KspReportRow, unknown>> = {};
    for (const [k, val] of Object.entries(rec)) {
      const f = REPORT_ALIASES[headerKey(k)];
      if (f && f !== "ignore" && v[f] === undefined) v[f] = typeof val === "string" ? val.trim() : val;
    }
    const id = String(v.order_id ?? "").trim();
    if (!/^[A-Za-z0-9._-]{1,40}$/.test(id)) return out.errors.push({ row, field: "order_id", message: "חסר מספר הזמנה תקין." });
    const status = STATUS_MAP[String(v.status ?? "").trim().toLowerCase()];
    if (!status) return out.errors.push({ row, field: "status", message: "סטטוס לא מזוהה (pending / paid / canceled, או ממתין / שולם / בוטל)." });
    if (seen.has(id)) { out.duplicates.push(id); return out.warnings.push({ row, field: "order_id", message: "הזמנה כפולה בקובץ; נשמרה הראשונה." }); }
    const commission = v.commission === undefined || v.commission === "" ? null : parsePrice(v.commission) ?? (String(v.commission).trim() === "0" ? 0 : null);
    if (v.commission !== undefined && v.commission !== "" && commission === null) out.warnings.push({ row, field: "commission", message: "סכום עמלה לא מזוהה; לא נשמר." });
    seen.add(id);
    out.items.push({ order_id: id, ordered_at: parseDate(v.ordered_at), status, commission,
      order_amount: v.order_amount === undefined || v.order_amount === "" ? null : parsePrice(v.order_amount),
      tracking_param: cleanText(v.tracking_param, 120).value, item_name: cleanText(v.item_name, 200).value });
  });
  return out;
}


export type ImportPlan = {
  chunks: string[]; // JSON arrays of raw records, each within the per-request row and byte limits
  rowsRead: number; rowsPlanned: number;
  duplicates: string[]; // UINs repeated across the whole file (first row wins, as in a single import)
  offsets: number[]; // file row offset of each chunk (for error row numbers)
  error?: string;
};

/** Splits a large file (up to KSP_MAX_FILE_ROWS rows) into per-request chunks. Pure: nothing is validated beyond the file shape and
 *  the UIN used for whole-file duplicate detection; every chunk is then validated by parseKspImport exactly as a normal import,
 *  so no catalog quality rule is relaxed. */
export function planKspImport(text: string, options: { affiliateId?: string; maxRows?: number; chunkRows?: number } = {}): ImportPlan {
  const plan: ImportPlan = { chunks: [], rowsRead: 0, rowsPlanned: 0, duplicates: [], offsets: [] };
  const maxRows = options.maxRows ?? KSP_MAX_FILE_ROWS;
  const chunkRows = Math.min(options.chunkRows ?? KSP_MAX_ROWS, KSP_MAX_ROWS);
  if (new TextEncoder().encode(text).length > KSP_MAX_FILE_BYTES) return { ...plan, error: "הקובץ גדול מדי (מעל 8MB). פצלו אותו." };
  const { records, error } = toRecords(text);
  if (error) return { ...plan, error };
  if (records.length > maxRows) return { ...plan, rowsRead: records.length, error: `עד ${maxRows} שורות בקובץ אחד.` };
  plan.rowsRead = records.length;
  const seen = new Set<string>();
  const kept: { rec: Record<string, unknown>; row: number }[] = [];
  records.forEach((rec, index) => {
    let uin = "";
    let link: string | undefined;
    for (const [k, val] of Object.entries(rec)) {
      const f = ALIASES[headerKey(k)];
      if (f === "uin" && uin === "" && val !== undefined && val !== "") uin = String(val).trim();
      if (f === "affiliate_url" && link === undefined) link = String(val ?? "");
    }
    if (!uin) uin = validateAffiliateUrl(link, options.affiliateId)?.uin ?? "";
    if (uin && seen.has(uin)) { plan.duplicates.push(uin); return; }
    if (uin) seen.add(uin);
    kept.push({ rec: { ...rec, __row: index + 2 }, row: index });
  });
  plan.rowsPlanned = kept.length;
  let current: { rec: Record<string, unknown>; row: number }[] = [];
  let bytes = 2;
  const flush = () => { if (current.length) { plan.chunks.push(JSON.stringify(current.map((c) => c.rec))); plan.offsets.push(current[0].row); current = []; bytes = 2; } };
  for (const item of kept) {
    const size = new TextEncoder().encode(JSON.stringify(item.rec)).length + 1;
    if (current.length >= chunkRows || (current.length && bytes + size > KSP_CHUNK_BYTES)) flush();
    current.push(item); bytes += size;
  }
  flush();
  return plan;
}
