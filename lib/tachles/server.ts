import "server-only";
// Server adapters for the TACHLES tables. The migration 20261213120000 is NOT applied in production yet:
// every call degrades to { available: false } instead of throwing, so pages and beacons never break.
import { rpc, storeConfigured } from "../catalog-store/server";
import type { SpecRow } from "./spec-audit";

export type Avail<T> = { available: true; data: T } | { available: false; reason: "not_configured" | "migration_missing" | "error" };

async function call<T>(fn: string, args: Record<string, unknown>): Promise<Avail<T>> {
  if (!storeConfigured()) return { available: false, reason: "not_configured" };
  try { return { available: true, data: (await rpc(fn, args)) as T }; }
  catch (e) {
    const m = e instanceof Error ? e.message : "";
    // 42883 undefined_function, PGRST202 function not found in schema cache
    return { available: false, reason: /DB_(42883|PGRST202)/.test(m) ? "migration_missing" : "error" };
  }
}

export const specList = (status?: string, category?: string, limit = 300) => call<SpecRow[]>("dp_spec_list", { status, category, limit });
export const specStats = () => call<{ category: string; status: string; n: number }[]>("dp_spec_stats", {});
export const specSave = (p: Record<string, unknown>) => call<{ id: number }>("dp_spec_save", p);
export const specDecide = (p: Record<string, unknown>) => call<{ ok: boolean }>("dp_spec_decide", p);
export const projectStats = (days = 30) => call<{ engine: string; event: string; template: string; n: number }[]>("dp_project_stats", { days });
export const projectTrack = (engine: string, event: string, template: string) => call<{ ok: boolean }>("dp_project_track", { engine, event, template });
