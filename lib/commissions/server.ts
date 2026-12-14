import "server-only";
import { createHash } from "node:crypto";
import { rpc } from "../catalog-store/server";
import { buildPreview, parseCsv, suggestMapping, type Mapping, type Preview, type ReportProvider, type ReportRow } from "../reports/commission-import";
import { readXlsx, XlsxError, XLSX_LIMITS } from "../reports/xlsx-read";

export type FileKind = "csv" | "xlsx";
export type Fx = { rate: number; source: string; date: string };
export type ImportInput = { provider: ReportProvider; fileName: string; bytes: Buffer; mapping?: Mapping; defaultCurrency?: "ILS" | "USD"; fx?: Fx | null };

/** Reads the uploaded bytes into a table. Fails with a short code, never with parser internals. */
export function readTable(bytes: Buffer, fileName: string): { kind: FileKind; table: string[][] } {
  if (bytes.length === 0) throw new Error("EMPTY_FILE");
  if (bytes.length > XLSX_LIMITS.fileBytes) throw new Error("FILE_TOO_LARGE");
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (isZip || /\.xlsx$/i.test(fileName)) {
    try { return { kind: "xlsx", table: readXlsx(bytes) }; }
    catch (e) { throw new Error(e instanceof XlsxError ? "XLSX_" + e.code : "XLSX_CORRUPT"); }
  }
  if (!/\.(csv|txt|tsv)$/i.test(fileName)) throw new Error("UNSUPPORTED_FILE");
  const text = bytes.toString("utf8").replace(/^﻿/, "");
  const table = parseCsv(text);
  if (table.length > XLSX_LIMITS.rows + 1) throw new Error("TOO_MANY_ROWS");
  return { kind: "csv", table };
}

export function validFx(fx: unknown): fx is Fx {
  if (!fx || typeof fx !== "object") return false;
  const f = fx as Record<string, unknown>;
  return typeof f.rate === "number" && f.rate > 0.5 && f.rate < 20 && typeof f.source === "string" && f.source.trim().length >= 3 &&
    typeof f.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && !Number.isNaN(Date.parse(f.date));
}

type Stored = { order_id: string; status: string; amount: number | null };

export async function previewImport(input: ImportInput) {
  const { kind, table } = readTable(input.bytes, input.fileName);
  const header = table[0] ?? [];
  const mapping = input.mapping ?? suggestMapping(header);
  const preview: Preview = buildPreview(table, mapping, { provider: input.provider, defaultCurrency: input.defaultCurrency });
  const stored = preview.rows.length
    ? ((await rpc("dp_commission_existing", { provider: input.provider, order_ids: preview.rows.map((r) => r.order_id) })) as Stored[])
    : [];
  const byId = new Map(stored.map((s) => [s.order_id, s]));
  const changes = preview.rows.filter((r) => { const s = byId.get(r.order_id); return s && (s.status !== r.status || Number(s.amount) !== Number(r.commission)); });
  return {
    kind, header, mapping, rowCount: Math.max(0, table.length - 1), preview, usdRows: preview.rows.filter((r) => r.currency === "USD").length,
    counts: { valid: preview.rows.length, rejected: preview.skipped, duplicatesInFile: preview.duplicatesInFile, existing: stored.length, newRows: preview.rows.length - stored.length, changed: changes.length },
    sample: preview.rows.slice(0, 20).map((r) => ({ ...r, known: byId.has(r.order_id) })),
    changes: changes.slice(0, 20).map((r) => ({ order_id: r.order_id, from: byId.get(r.order_id)?.status, to: r.status })),
  };
}

export async function runImport(input: ImportInput) {
  const p = await previewImport(input);
  if (p.preview.rows.length === 0) throw new Error("NOTHING_TO_IMPORT");
  const fx = validFx(input.fx) ? input.fx : null;
  const rows = p.preview.rows.map((r: ReportRow) => (r.currency === "USD" && fx ? { ...r, fx_rate: fx.rate, fx_source: fx.source.trim().slice(0, 120), fx_date: fx.date } : r));
  const rejected = p.preview.issues.filter((i) => i.code !== "duplicate").slice(0, 500);
  return rpc("dp_commission_import", {
    provider: input.provider, file_name: input.fileName.slice(0, 200), file_kind: p.kind, file_sha256: createHash("sha256").update(input.bytes).digest("hex"),
    rows, rejected, duplicates_in_file: p.preview.duplicatesInFile, mapping: p.mapping,
  });
}

export const commissionHistory = () => rpc("dp_commission_history", { limit: 20 });
export const commissionErrors = (id: number) => rpc("dp_commission_import_errors", { id });
export const commissionDashboard = (days = 90) => rpc("dp_commission_dashboard", { days });
