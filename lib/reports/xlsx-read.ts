// Minimal, dependency-free .xlsx reader for commission reports: first worksheet only, values only.
// An .xlsx is a zip of XML parts. Formulas are read as their cached value; styles are ignored, so Excel dates
// arrive as serial numbers (parseDate converts plausible ones). Guards bound memory: size, entries, rows, columns.
import { inflateRawSync } from "node:zlib";

export const XLSX_LIMITS = { fileBytes: 5_000_000, partBytes: 20_000_000, rows: 5000, cols: 60 } as const;
export type XlsxCode = "NOT_XLSX" | "TOO_LARGE" | "NO_SHEET" | "CORRUPT";
export class XlsxError extends Error {
  code: XlsxCode;
  constructor(code: XlsxCode) { super(code); this.code = code; }
}

type Entry = { name: string; method: number; csize: number; usize: number; offset: number };

function entries(buf: Buffer): Map<string, Entry> {
  if (buf.length > XLSX_LIMITS.fileBytes) throw new XlsxError("TOO_LARGE");
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new XlsxError("NOT_XLSX");
  const count = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16);
  const out = new Map<string, Entry>();
  for (let n = 0; n < count && n < 2000; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new XlsxError("CORRUPT");
    const nameLen = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), comment = buf.readUInt16LE(p + 32);
    out.set(buf.toString("utf8", p + 46, p + 46 + nameLen), { name: "", method: buf.readUInt16LE(p + 10), csize: buf.readUInt32LE(p + 20), usize: buf.readUInt32LE(p + 24), offset: buf.readUInt32LE(p + 42) });
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

function read(buf: Buffer, e: Entry): string {
  if (e.usize > XLSX_LIMITS.partBytes) throw new XlsxError("TOO_LARGE");
  if (buf.readUInt32LE(e.offset) !== 0x04034b50) throw new XlsxError("CORRUPT");
  const start = e.offset + 30 + buf.readUInt16LE(e.offset + 26) + buf.readUInt16LE(e.offset + 28);
  const raw = buf.subarray(start, start + e.csize);
  try {
    const data = e.method === 0 ? raw : e.method === 8 ? inflateRawSync(raw, { maxOutputLength: XLSX_LIMITS.partBytes }) : null;
    if (!data) throw new XlsxError("CORRUPT");
    return data.toString("utf8");
  } catch (err) { throw err instanceof XlsxError ? err : new XlsxError("CORRUPT"); }
}

const unescapeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&");
const textOf = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unescapeXml(m[1])).join("");
const colIndex = (ref: string) => { let n = 0; for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

export function readXlsx(buf: Buffer): string[][] {
  const zip = entries(buf);
  if (!zip.has("xl/workbook.xml")) throw new XlsxError("NOT_XLSX");
  const shared: string[] = [];
  const ss = zip.get("xl/sharedStrings.xml");
  if (ss) for (const m of read(buf, ss).matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)) shared.push(textOf(m[1]));
  // First sheet in workbook order: resolve its relationship, fall back to sheet1.
  const wb = read(buf, zip.get("xl/workbook.xml")!);
  const rid = wb.match(/<sheet\b[^>]*\br:id="([^"]+)"/)?.[1];
  const rels = zip.get("xl/_rels/workbook.xml.rels");
  let target = "worksheets/sheet1.xml";
  if (rid && rels) { const t = read(buf, rels).match(new RegExp('<Relationship\\b[^>]*Id="' + rid + '"[^>]*>'))?.[0].match(/Target="([^"]+)"/)?.[1]; if (t) target = t.replace(/^\/?(xl\/)?/, ""); }
  const sheet = zip.get("xl/" + target);
  if (!sheet) throw new XlsxError("NO_SHEET");
  const rows: string[][] = [];
  for (const rm of read(buf, sheet).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    if (rows.length >= XLSX_LIMITS.rows) throw new XlsxError("TOO_LARGE");
    const cells: string[] = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1]; const body = cm[2] ?? "";
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1]; const type = attrs.match(/\bt="([^"]+)"/)?.[1];
      const idx = ref ? colIndex(ref) : cells.length;
      if (idx >= XLSX_LIMITS.cols) continue;
      const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      const val = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? textOf(body) : v === undefined ? "" : unescapeXml(v);
      while (cells.length < idx) cells.push("");
      cells[idx] = val;
    }
    rows.push(cells);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}
