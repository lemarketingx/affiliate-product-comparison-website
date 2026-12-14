// The chunk loop behind the admin import screen, kept free of React so it can be tested end to end.
// Each chunk is its own request; a failed chunk stops the run, keeps what was saved, and the run resumes from that chunk.
import { planKspImport, type ImportIssue, type ImportPlan } from "./import.ts";

export type ChunkReply = { items: unknown[]; errors: ImportIssue[]; warnings: ImportIssue[]; duplicates?: string[]; rowsRead: number;
  saved?: { inserted?: number; updated?: number; not_found?: string[] } };
export type Post = (body: { action: string; text: string; format: "json"; verifiedNow: boolean }) => Promise<ChunkReply>;
export type RunState = { items: unknown[]; errors: ImportIssue[]; warnings: ImportIssue[]; duplicates: string[]; rowsRead: number;
  saved: { inserted: number; updated: number; not_found: string[] }; nextChunk: number; totalChunks: number; failedAt: number | null; failure: string | null };

export function emptyState(plan: ImportPlan): RunState {
  return { items: [], errors: [], warnings: [], duplicates: [...plan.duplicates], rowsRead: 0, saved: { inserted: 0, updated: 0, not_found: [] },
    nextChunk: 0, totalChunks: plan.chunks.length, failedAt: null, failure: null };
}

export async function runChunks(plan: ImportPlan, action: string, post: Post, opts: { verifiedNow?: boolean; state?: RunState; retries?: number;
  onProgress?: (done: number, total: number) => void } = {}): Promise<RunState> {
  const st: RunState = opts.state ? { ...opts.state, items: [...opts.state.items], errors: [...opts.state.errors], warnings: [...opts.state.warnings],
    saved: { ...opts.state.saved, not_found: [...opts.state.saved.not_found] }, failedAt: null, failure: null } : emptyState(plan);
  for (let i = st.nextChunk; i < plan.chunks.length; i++) {
    opts.onProgress?.(i, plan.chunks.length);
    let reply: ChunkReply | null = null;
    let last = "";
    for (let attempt = 0; attempt <= (opts.retries ?? 1) && !reply; attempt++) {
      try { reply = await post({ action, text: plan.chunks[i], format: "json", verifiedNow: opts.verifiedNow === true }); }
      catch (e) { last = e instanceof Error ? e.message : "ACTION_FAILED"; }
    }
    if (!reply) { st.failedAt = i; st.failure = last; st.nextChunk = i; return st; }
    st.items.push(...reply.items); st.errors.push(...reply.errors); st.warnings.push(...reply.warnings); st.rowsRead += reply.rowsRead;
    if (reply.saved) {
      st.saved.inserted += reply.saved.inserted ?? 0; st.saved.updated += reply.saved.updated ?? 0; st.saved.not_found.push(...(reply.saved.not_found ?? []));
    }
    st.nextChunk = i + 1;
  }
  opts.onProgress?.(plan.chunks.length, plan.chunks.length);
  return st;
}

/** CSV of rejected rows (formula characters neutralised), for download. */
export function errorsCsv(errors: ImportIssue[]): string {
  const cell = (v: unknown) => '"' + String(v).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&") + '"';
  return "﻿row,field,message\n" + errors.map((e) => [e.row, e.field, e.message].map(cell).join(",")).join("\n");
}
