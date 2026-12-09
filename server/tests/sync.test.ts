import request from 'supertest';
import { bearer, registerUser, setup } from './helpers';

const rec = (id: string, updatedAt: string, data: Record<string, unknown> = { word: id }, extra: object = {}) => ({ id, kind: 'flashcard', updatedAt, data, ...extra });
const T1 = '2026-12-06T09:00:00.000Z';
const T2 = '2026-12-06T09:30:00.000Z';

async function push(app: any, token: string, records: unknown[]) {
  return request(app).post('/sync/push').set(bearer(token)).send({ records });
}
const pull = (app: any, token: string, qs = '') => request(app).get('/sync/pull' + qs).set(bearer(token));

describe('sync auth', () => {
  it('needs a token to push and to pull', async () => {
    const { app } = setup();
    expect((await request(app).post('/sync/push').send({ records: [rec('a', T1)] })).status).toBe(401);
    expect((await request(app).get('/sync/pull')).status).toBe(401);
  });
});

describe('POST /sync/push and GET /sync/pull', () => {
  it('stores records and returns them with numbers in order', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    const p = await push(app, token, [rec('regret', T1), rec('harbour', T1)]);
    expect(p.status).toBe(200);
    expect(p.body.applied).toEqual(['regret', 'harbour']);
    expect(p.body.rejected).toEqual([]);

    const g = await pull(app, token);
    expect(g.body.records.map((r: any) => [r.id, r.seq])).toEqual([['regret', 1], ['harbour', 2]]);
    expect(g.body.nextAfter).toBe(2);
    expect(g.body.hasMore).toBe(false);
  });

  it('a newer change replaces an older one', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    await push(app, token, [rec('regret', T1, { interval: 1 })]);
    const p = await push(app, token, [rec('regret', T2, { interval: 3 })]);
    expect(p.body.applied).toEqual(['regret']);
    const g = await pull(app, token);
    expect(g.body.records).toHaveLength(1);
    expect(g.body.records[0].data).toEqual({ interval: 3 });
  });

  it('an older or equal change is rejected as stale and does not overwrite', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    await push(app, token, [rec('regret', T2, { interval: 3 })]);
    const older = await push(app, token, [rec('regret', T1, { interval: 1 })]);
    const same = await push(app, token, [rec('regret', T2, { interval: 9 })]);
    expect(older.body.rejected).toEqual([{ id: 'regret', reason: 'stale' }]);
    expect(same.body.rejected).toEqual([{ id: 'regret', reason: 'stale' }]);
    const g = await pull(app, token);
    expect(g.body.records[0].data).toEqual({ interval: 3 });
  });

  it('sending the same batch twice is safe', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    await push(app, token, [rec('a', T1)]);
    const again = await push(app, token, [rec('a', T1)]);
    expect(again.body.applied).toEqual([]);
    expect((await pull(app, token)).body.records).toHaveLength(1);
  });

  it('deletions sync as soft deletes', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    await push(app, token, [rec('a', T1)]);
    await push(app, token, [rec('a', T2, {}, { deletedAt: T2 })]);
    const g = await pull(app, token);
    expect(g.body.records[0].deletedAt).toBe(T2);
  });

  it('keeps each person data separate', async () => {
    const { app } = setup();
    const a = await registerUser(app, 'a@example.com');
    const b = await registerUser(app, 'b@example.com');
    await push(app, a.token, [rec('mine', T1)]);
    expect((await pull(app, b.token)).body.records).toEqual([]);
    // the same id for another person is a separate record
    const p = await push(app, b.token, [rec('mine', T1, { owner: 'b' })]);
    expect(p.body.applied).toEqual(['mine']);
    expect((await pull(app, a.token)).body.records[0].data).toEqual({ word: 'mine' });
  });

  it('pull only returns what changed after a number', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    await push(app, token, [rec('a', T1), rec('b', T1)]);
    await push(app, token, [rec('c', T1)]);
    const g = await pull(app, token, '?after=2');
    expect(g.body.records.map((r: any) => r.id)).toEqual(['c']);
    expect(g.body.nextAfter).toBe(3);
  });

  it('pages through many changes with hasMore', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    await push(app, token, ['a', 'b', 'c', 'd', 'e'].map((id) => rec(id, T1)));
    const first = await pull(app, token, '?limit=2');
    expect(first.body.records.map((r: any) => r.id)).toEqual(['a', 'b']);
    expect(first.body.hasMore).toBe(true);
    const second = await pull(app, token, `?limit=2&after=${first.body.nextAfter}`);
    expect(second.body.records.map((r: any) => r.id)).toEqual(['c', 'd']);
    const third = await pull(app, token, `?limit=2&after=${second.body.nextAfter}`);
    expect(third.body.records.map((r: any) => r.id)).toEqual(['e']);
    expect(third.body.hasMore).toBe(false);
  });

  it('a changed record moves to the end of the list', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    await push(app, token, [rec('a', T1), rec('b', T1)]);
    await push(app, token, [rec('a', T2, { v: 2 })]);
    const g = await pull(app, token, '?after=2');
    expect(g.body.records.map((r: any) => r.id)).toEqual(['a']);
  });

  it('rejects a date far in the future, so a wrong phone clock cannot lock a record', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    const p = await push(app, token, [rec('a', '2030-01-01T00:00:00.000Z')]);
    expect(p.body.rejected).toEqual([{ id: 'a', reason: 'future_timestamp' }]);
  });
});

describe('push validation', () => {
  it.each([
    ['no records', { records: [] }],
    ['an unknown kind', { records: [{ id: 'a', kind: 'wat', updatedAt: T1, data: {} }] }],
    ['a bad date', { records: [{ id: 'a', kind: 'flashcard', updatedAt: 'yesterday', data: {} }] }],
    ['a bad id', { records: [{ id: 'has space', kind: 'flashcard', updatedAt: T1, data: {} }] }],
    ['data that is too large', { records: [{ id: 'a', kind: 'flashcard', updatedAt: T1, data: { big: 'x'.repeat(21_000) } }] }],
  ])('rejects %s', async (_name, body) => {
    const { app } = setup();
    const { token } = await registerUser(app);
    const res = await request(app).post('/sync/push').set(bearer(token)).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_request');
  });

  it('rejects more than 500 records at once', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    const records = Array.from({ length: 501 }, (_, i) => rec(`r${i}`, T1));
    const res = await request(app).post('/sync/push').set(bearer(token)).send({ records });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/at most 500/);
  });

  it('rejects a bad pull query', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    expect((await pull(app, token, '?after=-1')).status).toBe(400);
    expect((await pull(app, token, '?limit=5000')).status).toBe(400);
  });
});
