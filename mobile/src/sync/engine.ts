// The sync logic, kept free of React and the network so it is easy to test.
// Rules (same as the server): the newest updatedAt wins, deletions are soft (deletedAt),
// and the server numbers every change so we can ask "what changed after number N?".
import { ApiError, NetworkError, PulledRecord, PullResult, PushResult, SyncRecord } from '../api/client';

export type SyncState = {
  records: Record<string, SyncRecord>; // everything this phone knows about, by id
  dirty: string[]; // ids changed on this phone and not yet accepted by the server
  cursor: number; // last server number we have seen
};

export const emptySyncState: SyncState = { records: {}, dirty: [], cursor: 0 };

const time = (iso: string) => Date.parse(iso);

/** A change made on this phone. Ignored if the phone already has a newer version. */
export function localChange(state: SyncState, rec: SyncRecord): SyncState {
  const existing = state.records[rec.id];
  if (existing && time(existing.updatedAt) > time(rec.updatedAt)) return state;
  return {
    ...state,
    records: { ...state.records, [rec.id]: rec },
    dirty: state.dirty.includes(rec.id) ? state.dirty : [...state.dirty, rec.id],
  };
}

/** The next group of changes to send. */
export function takePushBatch(state: SyncState, max = 500): SyncRecord[] {
  const batch: SyncRecord[] = [];
  let size = 0;
  for (const id of state.dirty.slice(0, max)) {
    const r = state.records[id];
    if (!r) continue;
    size += JSON.stringify(r).length * 3; // Tamil text takes up to 3 bytes a character
    if (batch.length && size > 900_000) break; // the server accepts 1 MB
    batch.push(r);
  }
  return batch;
}

/**
 * After a push: accepted changes are done. "stale" means the server already has something newer,
 * which arrives with the next pull. "future_timestamp" means the phone clock is wrong; the change is dropped from the queue and reported.
 */
export function applyPushResult(state: SyncState, sent: SyncRecord[], result: PushResult): { state: SyncState; problems: { id: string; reason: string }[] } {
  const sentIds = new Set(sent.map((r) => r.id));
  const done = new Set<string>([...result.applied, ...result.rejected.map((r) => r.id)].filter((id) => sentIds.has(id)));
  // If the record changed again while the push was running, it must stay in the queue.
  const sentVersion = new Map(sent.map((r) => [r.id, r.updatedAt]));
  const stillDirty = state.dirty.filter((id) => !done.has(id) || state.records[id]?.updatedAt !== sentVersion.get(id));
  return {
    state: { ...state, dirty: stillDirty },
    problems: result.rejected.filter((r) => r.reason === 'future_timestamp').map((r) => ({ id: r.id, reason: r.reason })),
  };
}

/** Merge what the server sent. A change still waiting to be sent wins if it is newer. */
export function applyPull(state: SyncState, pulled: PulledRecord[], nextAfter: number): { state: SyncState; applied: string[] } {
  const records = { ...state.records };
  const applied: string[] = [];
  for (const p of pulled) {
    const { seq: _seq, ...rec } = p;
    const local = records[rec.id];
    if (local && time(local.updatedAt) >= time(rec.updatedAt)) continue; // we already have this or newer
    records[rec.id] = rec;
    applied.push(rec.id);
  }
  return { state: { ...state, records, cursor: Math.max(state.cursor, nextAfter) }, applied };
}

export type SyncApi = {
  syncPush: (records: SyncRecord[]) => Promise<PushResult>;
  syncPull: (after: number, limit?: number) => Promise<PullResult>;
};

export type SyncSummary = { pushed: number; pulled: number; problems: { id: string; reason: string }[] };

/** One full sync: send our changes, then fetch everything new. Errors are thrown for the caller to classify. */
export async function runSync(initial: SyncState, api: SyncApi): Promise<{ state: SyncState; summary: SyncSummary }> {
  let state = initial;
  const summary: SyncSummary = { pushed: 0, pulled: 0, problems: [] };

  for (let i = 0; i < 20; i++) {
    const batch = takePushBatch(state);
    if (batch.length === 0) break;
    const result = await api.syncPush(batch);
    const r = applyPushResult(state, batch, result);
    state = r.state;
    summary.pushed += result.applied.length;
    summary.problems.push(...r.problems);
  }

  for (let i = 0; i < 50; i++) {
    const page = await api.syncPull(state.cursor);
    const r = applyPull(state, page.records, page.nextAfter);
    state = r.state;
    summary.pulled += r.applied.length;
    if (!page.hasMore) break;
  }
  return { state, summary };
}

export type SyncFailure = 'offline' | 'signedOut' | 'failed';

export function classifySyncError(e: unknown): SyncFailure {
  if (e instanceof NetworkError) return 'offline';
  if (e instanceof ApiError && e.status === 401) return 'signedOut';
  return 'failed';
}
