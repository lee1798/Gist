import request from 'supertest';
import { bearer, registerUser, setup } from './helpers';

const post = (app: any, body: object, token?: string) => {
  const r = request(app).post('/translate');
  return (token ? r.set(bearer(token)) : r).send(body);
};

describe('POST /translate', () => {
  it('translates a word, then answers repeats from the cache without asking again', async () => {
    const { app, calls } = setup();
    const first = await post(app, { word: 'regret' });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ word: 'regret', translation: 'வருத்தம்', cached: false });
    const second = await post(app, { word: 'regret' });
    expect(second.body.cached).toBe(true);
    expect(second.body.translation).toBe('வருத்தம்');
    expect(calls).toEqual(['regret']);
  });

  it('treats different letter cases as the same word', async () => {
    const { app, calls } = setup();
    await post(app, { word: 'Regret' });
    const again = await post(app, { word: 'REGRET' });
    expect(again.body.cached).toBe(true);
    expect(calls).toEqual(['regret']);
  });

  it('works for a signed-in user too', async () => {
    const { app } = setup();
    const { token } = await registerUser(app);
    expect((await post(app, { word: 'harbour' }, token)).status).toBe(200);
  });

  it.each([
    ['an empty word', { word: '' }],
    ['a missing word', {}],
    ['more than six words', { word: 'one two three four five six seven' }],
    ['digits', { word: 'abc123' }],
    ['a word that is too long', { word: 'a'.repeat(81) }],
    ['a sentence that is too long', { word: 'regret', sentence: 'x'.repeat(301) }],
  ])('rejects %s', async (_n, body) => {
    const { app, calls } = setup();
    const res = await post(app, body);
    expect(res.status).toBe(400);
    expect(calls).toEqual([]);
  });

  it('rejects a bad token even for translation', async () => {
    const { app } = setup();
    expect((await post(app, { word: 'regret' }, 'bad.token.here')).status).toBe(401);
  });

  it('answers 502 when the translation service fails, and does not cache the failure', async () => {
    const { app, behavior, calls } = setup();
    behavior.fail = true;
    const bad = await post(app, { word: 'regret' });
    expect(bad.status).toBe(502);
    expect(bad.body.error.code).toBe('translation_failed');
    behavior.fail = false;
    const good = await post(app, { word: 'regret' });
    expect(good.status).toBe(200);
    expect(calls).toEqual(['regret', 'regret']);
  });

  it('answers 502 when the service returns something unusable', async () => {
    const { app, behavior } = setup();
    behavior.result = { translation: '', meaning: 'x' };
    expect((await post(app, { word: 'regret' })).status).toBe(502);
  });
});

describe('translation limits', () => {
  it('guests get a daily number of new translations, and the limit resets the next day', async () => {
    const { app, clock } = setup({ limits: { authPerMinute: 1000, guestTranslationsPerDay: 3, translatePerMinute: 1000 } });
    for (const w of ['one', 'two', 'three']) expect((await post(app, { word: w })).status).toBe(200);
    const blocked = await post(app, { word: 'four' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('daily_limit');
    // words that are already cached are still free
    expect((await post(app, { word: 'one' })).status).toBe(200);
    clock.advance(24 * 60 * 60_000 + 1000);
    expect((await post(app, { word: 'four' })).status).toBe(200);
  });

  it('signed-in people are not held to the guest daily limit', async () => {
    const { app } = setup({ limits: { authPerMinute: 1000, guestTranslationsPerDay: 1, translatePerMinute: 1000 } });
    const { token } = await registerUser(app);
    for (const w of ['one', 'two', 'three']) expect((await post(app, { word: w }, token)).status).toBe(200);
  });

  it('limits how fast anyone can ask, to protect the translation quota', async () => {
    const { app, clock } = setup({ limits: { authPerMinute: 1000, translatePerMinute: 2, guestTranslationsPerDay: 1000 } });
    expect((await post(app, { word: 'one' })).status).toBe(200);
    expect((await post(app, { word: 'one' })).status).toBe(200);
    const blocked = await post(app, { word: 'one' });
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();
    clock.advance(61_000);
    expect((await post(app, { word: 'one' })).status).toBe(200);
  });
});
