// Commission report import: pure parsing, column mapping, validation and duplicate detection.
// Nothing here is revenue by itself: rows become revenue only after an admin applies a validated preview of an
// official provider report. Sample or estimated figures are never imported through this path.

export type ReportStatus = "pending" | "paid" | "canceled";
export type ReportProvider = "ksp" | "aliexpress";
export type Field = "order_id" | "product_id" | "ordered_at" | "status" | "commission" | "order_amount" | "currency" | "tracking_param" | "item_name";
export type Mapping = Partial<Record<Field, number>>;

export type ReportRow = {
  provider: ReportProvider; order_id: string; ordered_at: string | null; status: ReportStatus;
  commission: number | null; order_amount: number | null; currency: "ILS" | "USD";
  tracking_param: string | null; item_name: string | null; product_id: string | null;
};
export type RowIssue = { line: number; code: string; message: string };
export type Preview = {
  rows: ReportRow[]; issues: RowIssue[]; duplicatesInFile: number; skipped: number;
  totals: Record<string, { pending: number; paid: number; canceled: number }>;
};

/** RFC 4180-style parser: quoted fields, doubled quotes, CRLF, comma/semicolon/tab auto-detected. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const first = src.split(/\r?\n/, 1)[0] ?? "";
  const delim = [",", ";", "\t"].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const out: string[][] = []; let row: string[] = []; let cur = ""; let q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cur); out.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur !== "" || row.length) { row.push(cur); out.push(row); }
  return out.filter((r) => r.some((v) => v.trim() !== ""));
}

const norm = (s: string) => s.toLowerCase().replace(/[\s_\-"'׳״.()]/g, "");
const ALIASES: Record<Field, string[]> = {
  order_id: ["orderid", "ordernumber", "order", "מספרהזמנה", "מזהההזמנה", "הזמנה", "transactionid"],
  ordered_at: ["orderedat", "orderdate", "date", "תאריך", "תאריךהזמנה", "ordertime", "createdat"],
  status: ["status", "סטטוס", "מצב", "orderstatus", "commissionstatus", "סטטוסעמלה"],
  commission: ["commission", "עמלה", "סכוםעמלה", "commissionamount", "estimatedcommission", "paidcommission"],
  order_amount: ["orderamount", "amount", "סכוםהזמנה", "סכום", "total", "ordertotal", "salesamount"],
  currency: ["currency", "מטבע"],
  product_id: ["productid", "itemid", "מזההמוצר", "מוצר_id", "מקט", "uin", "itemnumber", "productcode"],
  tracking_param: ["trackingid", "trackingparam", "tracking", "subid", "מזההמעקב", "clickid", "aff_sub"],
  item_name: ["itemname", "product", "productname", "שםמוצר", "מוצר", "title"],
};

/** Suggest a column mapping from header names (Hebrew or English). The admin can override it. */
export function suggestMapping(header: string[]): Mapping {
  const m: Mapping = {}; const used = new Set<number>();
  for (const f of Object.keys(ALIASES) as Field[]) {
    const idx = header.findIndex((h, i) => !used.has(i) && ALIASES[f].includes(norm(h)));
    if (idx >= 0) { m[f] = idx; used.add(idx); }
  }
  return m;
}

export function parseAmount(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  let s = raw.replace(/[₪$\s ]|ILS|USD|ש"ח|שח/gi, "").trim();
  if (!s) return null;
  if (/^\(.*\)$/.test(s)) s = "-" + s.slice(1, -1);
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** Statuses from provider words. Unknown words are an issue, never silently "paid". */
export function parseStatus(raw: string | undefined): ReportStatus | null {
  const s = norm(raw ?? "");
  if (!s) return null;
  if (/(cancel|refund|reject|void|בוטל|ביטול|זיכוי|נדחה|הוחזר|invalid)/.test(s)) return "canceled";
  if (/(paid|settled|completed|finished|approved|שולם|אושר|הושלם|סגור)/.test(s)) return "paid";
  if (/(pending|wait|process|open|created|ממתין|בטיפול|פתוח|נוצר|estimated)/.test(s)) return "pending";
  return null;
}

export function parseDate(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  // Excel serial day numbers (1900 system), plausible years 2000-2064 only.
  if (/^\d{5}(\.\d+)?$/.test(s) && Number(s) >= 36526 && Number(s) < 60000) return new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86_400_000).toISOString();
  const he = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  const d = he ? new Date(Date.UTC(+he[3], +he[2] - 1, +he[1], +(he[4] ?? 0), +(he[5] ?? 0)))
    : /^\d{4}-\d{2}-\d{2}/.test(s) ? new Date(s.length === 10 ? s + "T00:00:00Z" : s) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  if (he && (d.getUTCMonth() !== +he[2] - 1 || d.getUTCDate() !== +he[1])) return null;
  return d.toISOString();
}

export type ImportOptions = { provider: ReportProvider; defaultCurrency?: "ILS" | "USD"; now?: Date };

/** Validate every row against the mapping. Invalid rows are reported with their line number and are not imported. */
export function buildPreview(table: string[][], mapping: Mapping, opt: ImportOptions): Preview {
  const issues: RowIssue[] = []; const rows: ReportRow[] = []; const seen = new Map<string, number>();
  let dup = 0; let skipped = 0;
  const now = opt.now ?? new Date();
  const cell = (r: string[], f: Field) => (mapping[f] === undefined ? undefined : r[mapping[f] as number]);
  const defCur = opt.defaultCurrency ?? (opt.provider === "ksp" ? "ILS" : "USD");
  if (mapping.order_id === undefined) issues.push({ line: 1, code: "no_order_id", message: "לא מופה עמודת מזהה הזמנה." });
  if (mapping.status === undefined) issues.push({ line: 1, code: "no_status", message: "לא מופתה עמודת סטטוס: אי אפשר לדעת מה שולם." });
  if (issues.length) return { rows, issues, duplicatesInFile: 0, skipped: table.length, totals: {} };
  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    const id = (cell(r, "order_id") ?? "").trim();
    const bad = (code: string, message: string) => { issues.push({ line, code, message }); skipped++; };
    if (!/^[A-Za-z0-9._-]{1,40}$/.test(id)) return bad("bad_order_id", "מזהה הזמנה חסר או לא תקין.");
    const status = parseStatus(cell(r, "status"));
    if (!status) return bad("bad_status", "סטטוס לא מוכר: " + (cell(r, "status") ?? ""));
    const commissionRaw = cell(r, "commission"); const commission = parseAmount(commissionRaw);
    if (commissionRaw?.trim() && commission === null) return bad("bad_commission", "סכום עמלה לא תקין.");
    if (commission !== null && commission < 0 && status !== "canceled") return bad("negative_commission", "עמלה שלילית מותרת רק בהזמנה מבוטלת.");
    const amountRaw = cell(r, "order_amount"); const amount = parseAmount(amountRaw);
    if (amountRaw?.trim() && (amount === null || amount < 0)) return bad("bad_amount", "סכום הזמנה לא תקין.");
    const dateRaw = cell(r, "ordered_at"); const date = parseDate(dateRaw);
    if (dateRaw?.trim() && !date) return bad("bad_date", "תאריך לא תקין: " + dateRaw);
    if (date && new Date(date) > new Date(now.getTime() + 86400000)) return bad("future_date", "תאריך עתידי.");
    const curRaw = (cell(r, "currency") ?? "").trim().toUpperCase();
    const currency = curRaw === "" ? defCur : curRaw === "ILS" || curRaw === "NIS" || curRaw === "₪" ? "ILS" : curRaw === "USD" || curRaw === "$" ? "USD" : null;
    if (!currency) return bad("bad_currency", "מטבע לא נתמך: " + curRaw);
    if (opt.provider === "ksp" && currency !== "ILS") return bad("currency_mismatch", "דוח KSP חייב להיות בשקלים.");
    if (seen.has(id)) { dup++; issues.push({ line, code: "duplicate", message: `הזמנה ${id} מופיעה גם בשורה ${seen.get(id)}: נשמרת השורה האחרונה.` }); const k = rows.findIndex((x) => x.order_id === id); rows.splice(k, 1); }
    seen.set(id, line);
    rows.push({ provider: opt.provider, order_id: id, ordered_at: date, status, commission: commission === null ? null : Math.abs(commission), order_amount: amount,
      currency, product_id: /^\d{4,24}$/.test((cell(r, "product_id") ?? "").trim()) ? (cell(r, "product_id") ?? "").trim() : null, tracking_param: (cell(r, "tracking_param") ?? "").trim().slice(0, 120) || null, item_name: (cell(r, "item_name") ?? "").trim().slice(0, 200) || null });
  });
  const totals: Preview["totals"] = {};
  for (const r of rows) { const t = (totals[r.currency] ??= { pending: 0, paid: 0, canceled: 0 }); t[r.status] = Math.round((t[r.status] + (r.commission ?? 0)) * 100) / 100; }
  return { rows, issues, duplicatesInFile: dup, skipped, totals };
}

/** Rows already stored with the same (provider, order_id): shown as updates, not as new revenue. */
export function splitAgainstStored(rows: ReportRow[], stored: ReadonlySet<string>) {
  return { created: rows.filter((r) => !stored.has(r.order_id)), updated: rows.filter((r) => stored.has(r.order_id)) };
}
