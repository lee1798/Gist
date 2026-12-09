// Checks that the phone's sync logic (mobile/src/sync/engine.ts) and this server agree with each other.
// It looks for the app code next to this folder and skips itself if it is not there.
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { bearer, registerUser, setup } from './helpers';

const candidates = ['../../mobile/src/sync/engine', '../../project/src/sync/engine', '../../gist-starter/src/sync/engine'];
const found = candidates.find((c) => fs.existsSync(path.resolve(__dirname, c + '.ts')));
const maybe = found ? describe : describe.skip;

maybe('phone sync logic against the real server', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const engine = require(path.resolve(__dirname, found ?? candidates[0])) as any;

  function phone(app: any, token: string) {
    const api = {
      syncPush: async (records: any[]) => (await request(app).post('/sync/push').set(bearer(token)).send({ records })).body,
      syncPull: async (after: number, limit = 500) => (await request(app).get(`/sync/pull?after=${after}&limit=${limit}`).set(bearer(token))).body,
    };
    return { state: engine.emptySyncState as any, api };
  }

  const T1 = '2026-12-06T09:00:00.000Z';
  const T2 = '2026-12-06T09:30:00.000Z';
  const card = (id: string, updatedAt: string, data: Record<string, unknown>, extra: object = {}) => ({ id, kind: 'flashcard' as const, updatedAt, data, ...extra });

  it('two phones with the same account end up with the same data', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    const a = phone(app, token);
    const b = phone(app, token);

    a.state = engine.localChange(a.state, card('regret', T1, { ease: 2.5 }));
    a.state = (await engine.runSync(a.state, a.api)).state;

    b.state = (await engine.runSync(b.state, b.api)).state;
    expect(b.state.records.regret.data).toEqual({ ease: 2.5 });

    b.state = engine.localChange(b.state, card('regret', T2, { ease: 2.3 }));
    b.state = engine.localChange(b.state, card('harbour', T2, { ease: 2.5 }));
    b.state = (await engine.runSync(b.state, b.api)).state;

    a.state = (await engine.runSync(a.state, a.api)).state;
    expect(a.state.records.regret.data).toEqual({ ease: 2.3 });
    expect(Object.keys(a.state.records).sort()).toEqual(['harbour', 'regret']);
    expect(a.state.dirty).toEqual([]);
    expect(b.state.dirty).toEqual([]);
  });

  it('a deletion on one phone reaches the other', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    const a = phone(app, token);
    const b = phone(app, token);
    a.state = engine.localChange(a.state, card('w', T1, { x: 1 }));
    a.state = (await engine.runSync(a.state, a.api)).state;
    b.state = (await engine.runSync(b.state, b.api)).state;
    b.state = engine.localChange(b.state, card('w', T2, {}, { deletedAt: T2 }));
    b.state = (await engine.runSync(b.state, b.api)).state;
    a.state = (await engine.runSync(a.state, a.api)).state;
    expect(a.state.records.w.deletedAt).toBe(T2);
  });

  it('a wrong phone clock is reported and does not block later syncs', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    const a = phone(app, token);
    a.state = engine.localChange(a.state, card('bad', '2031-01-01T00:00:00.000Z', {}));
    a.state = engine.localChange(a.state, card('good', T1, {}));
    const r = await engine.runSync(a.state, a.api);
    expect(r.summary.problems).toEqual([{ id: 'bad', reason: 'future_timestamp' }]);
    expect(r.state.dirty).toEqual([]);
    expect(r.summary.pushed).toBe(1);
  });
});
