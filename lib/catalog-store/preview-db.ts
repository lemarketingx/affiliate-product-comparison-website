import "server-only";
import { Pool } from "pg";
import { previewDatabaseUrl } from "../preview-mode";

// CATALOG PREVIEW data path: a direct connection as the read-only role `dp_preview_ro`
// (supabase/proposals/catalog-preview-role). No service role, no PostgREST, no writes.
// Only the functions the caller already allow-listed (READ_ONLY_RPCS) reach this module.
let pool: Pool | null = null;
function getPool() {
  const url = previewDatabaseUrl();
  if (!url) throw new Error("PREVIEW_DB_NOT_CONFIGURED");
  pool ??= new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000, ssl: { rejectUnauthorized: true } });
  return pool;
}

export async function previewRpc(fn: string, args: unknown): Promise<unknown> {
  if (!/^dp_[a-z_]+$/.test(fn)) throw new Error("INVALID_RPC");
  try {
    const r = await getPool().query(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(args ?? {})]);
    return r.rows[0]?.r ?? null;
  } catch (e) {
    const code = (e as { code?: string }).code;
    throw new Error("DB_" + String(code ?? "ERROR").replace(/[^A-Za-z0-9]/g, "").slice(0, 20));
  }
}
