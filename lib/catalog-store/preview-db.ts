import "server-only";
import { Pool } from "pg";
import { previewDatabaseUrl } from "../preview-mode";

// CATALOG PREVIEW data path: a direct connection as the read-only role `dp_preview_ro`
// (supabase/proposals/catalog-preview-role, revision 2: wrapper functions only, no table access). No service role, no PostgREST, no writes.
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
  // Defence in depth on top of the role: every call runs inside an explicit READ ONLY transaction, so it also holds behind a
  // transaction-mode pooler (Supabase Supavisor), where role-level session defaults can be lost between statements.
  // The wrappers live in schema dp_preview (commission and internal keys stripped); the public schema is not reachable.
  const client = await getPool().connect();
  try {
    await client.query("begin read only");
    const r = await client.query(`select dp_preview.${fn}($1::jsonb) as r`, [JSON.stringify(args ?? {})]);
    await client.query("commit");
    return r.rows[0]?.r ?? null;
  } catch (e) {
    await client.query("rollback").catch(() => undefined);
    const code = (e as { code?: string }).code;
    throw new Error("DB_" + String(code ?? "ERROR").replace(/[^A-Za-z0-9]/g, "").slice(0, 20));
  } finally {
    client.release();
  }
}
