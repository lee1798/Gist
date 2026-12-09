import { ApiError, NetworkError, PulledRecord, PushResult, SyncRecord } from '../api/client';
import { applyPull, applyPushResult, classifySyncError, emptySyncState, localChange, runSync, SyncApi, takePushBatch } from './engine';

const T1 = '2026-12-06T09:00:00.000Z';
const T2 = '2026-12-06T09:30:00.000Z';
const T3 = '2026-12-06T10:00:00.000Z';
const rec = (id: string, updatedAt: string, data: Record<string, unknown> = {}): SyncRecord => ({ id, kind: 'flashcard', updatedAt, data });
const pulled = (r: SyncRecord, seq: number): PulledRecord => ({ ...r, seq });

describe('localChange', () => {
  it('stores the change and queues it', () => {
    const s = localChange(emptySyncState, rec('a', T1));
    expect(s.records.a.updatedAt).toBe(T1);
    expect(s.dirty).toEqual(['a']);
  });
  it('queues an id only once', () => {
    let s = localChange(emptySyncState, rec('a', T1));
    s = localChange(s, rec('a', T2, { v: 2 }));
    expect(s.dirty).toEqual(['a']);
    expect(s.records.a.data).toEqual({ v: 2 });
  });
  it('ignores a change older than what the phone has', () => {
    const s = localChange(emptySyncState, rec('a', T2));
    expect(localChange(s, rec('a', T1))).toBe(s);
  });
});

describe('takePushBatch', () => {
  it('returns queued records in order, up to the limit', () => {
    let s = emptySyncState;
    ['a', 'b', 'c'].forEach((id) => (s = localChange(s, rec(id, T1))));
    expect(takePushBatch(s, 2).map((r) => r.id)).toEqual(['a', 'b']);
  });
});

describe('applyPushResult', () => {
  const result = (over: Partial<PushResult>): PushResult => ({ applied: [], rejected: [], serverTime: T3, ...over });

  it('clears accepted changes from the queue', () => {
    const s = localChange(localChange(emptySyncState, rec('a', T1)), rec('b', T1));
    const sent = takePushBatch(s);
    const r = applyPushResult(s, sent, result({ applied: ['a', 'b'] }));
    expect(r.state.dirty).toEqual([]);
  });

  it('clears stale changes too, because the newer version will arrive with the next pull', () => {
    const s = localChange(emptySyncState, rec('a', T1));
    const r = applyPushResult(s, takePushBatch(s), result({ rejected: [{ id: 'a', reason: 'stale' }] }));
    expect(r.state.dirty).toEqual([]);
    expect(r.problems).toEqual([]);
  });

  it('reports a wrong phone clock as a problem and drops the change', () => {
    const s = localChange(emptySyncState, rec('a', '2031-01-01T00:00:00.000Z'));
    const r = applyPushResult(s, takePushBatch(s), result({ rejected: [{ id: 'a', reason: 'future_timestamp' }] }));
    expect(r.problems).toEqual([{ id: 'a', reason: 'future_timestamp' }]);
    expect(r.state.dirty).toEqual([]);
  });

  it('keeps a record queued if it changed again while the push was running', () => {
    let s = localChange(emptySyncState, rec('a', T1));
    const sent = takePushBatch(s);
    s = localChange(s, rec('a', T2, { v: 2 })); // edited during the push
    const r = applyPushResult(s, sent, result({ applied: ['a'] }));
    expect(r.state.dirty).toEqual(['a']);
  });
});

describe('applyPull', () => {
  it('adds new records and moves the cursor', () => {
    const r = applyPull(emptySyncState, [pulled(rec('a', T1), 1), pulled(rec('b', T1), 2)], 2);
    expect(Object.keys(r.state.records).sort()).toEqual(['a', 'b']);
    expect(r.state.cursor).toBe(2);
    expect(r.applied).toEqual(['a', 'b']);
  });
  it('replaces an older local version with a newer remote one', () => {
    const s = localChange(emptySyncState, rec('a', T1, { v: 1 }));
    const r = applyPull(s, [pulled(rec('a', T2, { v: 2 }), 5)], 5);
    expect(r.state.records.a.data).toEqual({ v: 2 });
  });
  it('keeps a newer local change that is still waiting to be sent', () => {
    const s = localChange(emptySyncState, rec('a', T3, { v: 'mine' }));
    const r = applyPull(s, [pulled(rec('a', T2, { v: 'theirs' }), 5)], 5);
    expect(r.state.records.a.data).toEqual({ v: 'mine' });
    expect(r.state.dirty).toEqual(['a']);
    expect(r.applied).toEqual([]);
  });
  it('never moves the cursor backwards', () => {
    const s = { ...emptySyncState, cursor: 9 };
    expect(applyPull(s, [], 3).state.cursor).toBe(9);
  });
  it('applies a soft delete', () => {
    const s = localChange(emptySyncState, rec('a', T1));
    const r = applyPull(s, [pulled({ ...rec('a', T2), deletedAt: T2 }, 3)], 3);
    expect(r.state.records.a.deletedAt).toBe(T2);
  });
});

describe('runSync', () => {
  // A tiny fake server that follows the same rules as the real one.
  function fakeServer(initial: PulledRecord[] = []) {
    const rows = new Map<string, PulledRecord>(initial.map((r) => [r.id, r]));
    let seq = initial.reduce((m, r) => Math.max(m, r.seq), 0);
    const calls = { push: 0, pull: 0 };
    const api: SyncApi = {
      async syncPush(records) {
        calls.push++;
        const applied: string[] = [];
        const rejected: PushResult['rejected'] = [];
        for (const r of records) {
          const ex = rows.get(r.id);
          if (ex && Date.parse(ex.updatedAt) >= Date.parse(r.updatedAt)) rejected.push({ id: r.id, reason: 'stale' });
          else {
            rows.set(r.id, { ...r, seq: ++seq });
            applied.push(r.id);
          }
        }
        return { applied, rejected, serverTime: T3 };
      },
      async syncPull(after, limit = 500) {
        calls.pull++;
        const all = [...rows.values()].filter((r) => r.seq > after).sort((a, b) => a.seq - b.seq);
        const page = all.slice(0, limit);
        return { records: page, nextAfter: page.length ? page[page.length - 1].seq : after, hasMore: all.length > limit };
      },
    };
    return { api, rows, calls };
  }

  it('sends local changes and receives remote ones', async () => {
    const server = fakeServer([pulled(rec('remote', T1), 1)]);
    const local = localChange(emptySyncState, rec('mine', T2));
    const { state, summary } = await runSync(local, server.api);
    expect(summary.pushed).toBe(1);
    expect(state.dirty).toEqual([]);
    expect(Object.keys(state.records).sort()).toEqual(['mine', 'remote']);
    expect(server.rows.has('mine')).toBe(true);
  });

  it('two phones end up with the same data', async () => {
    const server = fakeServer();
    const phoneA = (await runSync(localChange(emptySyncState, rec('word', T1, { by: 'A' })), server.api)).state;
    const phoneB0 = localChange(emptySyncState, rec('other', T2, { by: 'B' }));
    const phoneB = (await runSync(phoneB0, server.api)).state;
    const phoneA2 = (await runSync(phoneA, server.api)).state;
    expect(Object.keys(phoneB.records).sort()).toEqual(['other', 'word']);
    expect(Object.keys(phoneA2.records).sort()).toEqual(['other', 'word']);
  });

  it('the newer edit wins on both phones', async () => {
    const server = fakeServer();
    const a = (await runSync(localChange(emptySyncState, rec('w', T1, { v: 'old' })), server.api)).state;
    const b0 = (await runSync(emptySyncState, server.api)).state; // B gets the old version
    const b1 = localChange(b0, rec('w', T3, { v: 'new' }));
    await runSync(b1, server.api);
    const a2 = (await runSync(a, server.api)).state;
    expect(a2.records.w.data).toEqual({ v: 'new' });
  });

  it('keeps pulling while the server says there is more', async () => {
    const many = Array.from({ length: 5 }, (_, i) => pulled(rec(`r${i}`, T1), i + 1));
    const server = fakeServer(many);
    const patched: SyncApi = { ...server.api, syncPull: (after) => server.api.syncPull(after, 2) };
    const { state } = await runSync(emptySyncState, patched);
    expect(Object.keys(state.records)).toHaveLength(5);
    expect(state.cursor).toBe(5);
    expect(server.calls.pull).toBeGreaterThanOrEqual(3);
  });

  it('does nothing to push when nothing changed', async () => {
    const server = fakeServer();
    await runSync(emptySyncState, server.api);
    expect(server.calls.push).toBe(0);
  });

  it('lets the error through so the caller can show it, and keeps the queue', async () => {
    const failing: SyncApi = { syncPush: async () => { throw new NetworkError('offline'); }, syncPull: async () => { throw new NetworkError('offline'); } };
    const local = localChange(emptySyncState, rec('a', T1));
    await expect(runSync(local, failing)).rejects.toBeInstanceOf(NetworkError);
    expect(local.dirty).toEqual(['a']);
  });
});

describe('classifySyncError', () => {
  it('maps errors to what the app should show', () => {
    expect(classifySyncError(new NetworkError('x'))).toBe('offline');
    expect(classifySyncError(new ApiError(401, 'unauthorized', 'x'))).toBe('signedOut');
    expect(classifySyncError(new ApiError(500, 'internal', 'x'))).toBe('failed');
    expect(classifySyncError(new Error('?'))).toBe('failed');
  });
});
