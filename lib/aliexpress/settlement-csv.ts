const MAX_ROWS = 25_000;
const ZERO = BigInt(0);
const PRECISION = BigInt(1_000_000);
export const SETTLEMENT_FILE_LIMIT = 2 * 1024 * 1024;

export type SettlementColumns = { reference: number; status: number; amount: number; currency: number };

function readSeparated(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let afterQuote = false;

  function pushCell() {
    row.push(cell.trim());
    cell = "";
    afterQuote = false;
  }

  function pushRow() {
    pushCell();
    if (row.some(Boolean)) rows.push(row);
    if (rows.length > MAX_ROWS + 1) throw Error("הקובץ מכיל יותר מדי שורות.");
    row = [];
  }

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        i++;
        cell += '"';
      } else if (char === '"') {
        quoted = false;
        afterQuote = true;
      } else cell += char;
    } else if (char === delimiter) pushCell();
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      pushRow();
    } else if (afterQuote && char.trim()) {
      throw Error("נמצאה שורה עם מירכאות לא תקינות.");
    } else if (char === '"') {
      if (cell.trim()) throw Error("נמצאה שורה עם מירכאות לא תקינות.");
      cell = "";
      quoted = true;
    } else cell += char;
  }
  if (quoted) throw Error("נמצאה שורה עם מירכאות שלא נסגרו.");
  if (cell || row.length) pushRow();
  return rows;
}

export function readSettlementCsv(raw: string) {
  if (raw.length > SETTLEMENT_FILE_LIMIT) throw Error("בחרו קובץ עד 2MB.");
  const text = raw.replace(/^\uFEFF/, "");
  const firstLine = text.split(/[\r\n]/, 1)[0];
  const separators = [",", ";", "\t"].map((delimiter) => {
    try { return { delimiter, columns: readSeparated(firstLine, delimiter)[0]?.length ?? 0 }; }
    catch { return { delimiter, columns: 0 }; }
  });
  const best = separators.sort((a, b) => b.columns - a.columns)[0];
  if (best.columns < 4) throw Error("נדרשות עמודות נפרדות למזהה, סטטוס, סכום ומטבע.");
  const [headers, ...rows] = readSeparated(text, best.delimiter);
  if (!rows.length) throw Error("הקובץ אינו כולל שורות נתונים.");
  if (rows.some((row) => row.length !== headers.length)) throw Error("מספר העמודות משתנה בין השורות. בדקו את פורמט ה־CSV.");
  return { headers, rows };
}

function scaledAmount(raw: string): bigint | null {
  if (!/^-?\d{1,10}(?:\.\d{1,6})?$/.test(raw)) return null;
  const [integer, decimals = ""] = raw.replace(/^-/, "").split(".");
  const amount = BigInt(integer) * PRECISION + BigInt(decimals.padEnd(6, "0"));
  return raw.startsWith("-") ? -amount : amount;
}

function toDecimal(amount: bigint): string {
  const absolute = amount < ZERO ? -amount : amount;
  const fraction = (absolute % PRECISION).toString().padStart(6, "0").replace(/0+$/, "");
  return (amount < ZERO ? "-" : "") + (absolute / PRECISION).toString() + (fraction ? "." + fraction : "");
}

export function summarizeSettlements(rows: readonly string[][], columns: SettlementColumns) {
  const selected = Object.values(columns);
  if (new Set(selected).size !== 4 || selected.some((index) => !Number.isInteger(index) || index < 0 || index >= (rows[0]?.length ?? 0))) {
    throw Error("יש לבחור ארבע עמודות שונות.");
  }
  const orders = new Map<string, { settled: boolean; amount: bigint | null; currency: string; conflict: boolean }>();
  let malformedReferences = 0;
  let duplicates = 0;
  for (const row of rows) {
    const reference = row[columns.reference];
    if (!reference) { malformedReferences++; continue; }
    const status = row[columns.status].toLowerCase().replace(/\s+/g, " ");
    const settled = status === "completed settlement" || status === "settled";
    const next = { settled, amount: scaledAmount(row[columns.amount]), currency: row[columns.currency].toUpperCase(), conflict: false };
    const previous = orders.get(reference);
    if (!previous) orders.set(reference, next);
    else if (previous.settled !== next.settled || previous.amount !== next.amount || previous.currency !== next.currency) {
      previous.conflict = true;
    } else duplicates++;
  }

  let included = 0;
  let skipped = 0;
  let conflicts = 0;
  const totals = new Map<string, bigint>();
  for (const row of orders.values()) {
    if (row.conflict) { conflicts++; continue; }
    if (!row.settled || row.amount === null || !/^[A-Z]{3}$/.test(row.currency)) { skipped++; continue; }
    included++;
    totals.set(row.currency, (totals.get(row.currency) ?? ZERO) + row.amount);
  }
  return {
    included, skipped, conflicts, duplicates, malformedReferences,
    totals: Array.from(totals, ([currency, amount]) => ({ currency, amount: toDecimal(amount) })).sort((a, b) => a.currency.localeCompare(b.currency)),
  };
}
