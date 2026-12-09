import { ApiError, createApiClient, NetworkError } from './client';

const reply = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as unknown as Response;

describe('api client', () => {
  it('sends JSON and the token, and returns the answer', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const api = createApiClient({
      baseUrl: 'https://api.example.com/',
      getToken: () => 'TOKEN',
      fetchFn: (async (url: string, init: RequestInit) => {
        seen = { url, init };
        return reply({ word: 'regret', translation: 'x', meaning: 'm', cached: false });
      }) as unknown as typeof fetch,
    });
    const r = await api.translate('regret', 'a sentence');
    expect(r.word).toBe('regret');
    expect(seen!.url).toBe('https://api.example.com/translate');
    expect((seen!.init.headers as Record<string, string>).authorization).toBe('Bearer TOKEN');
    expect(JSON.parse(String(seen!.init.body))).toEqual({ word: 'regret', sentence: 'a sentence' });
  });

  it('sends no token for guests', async () => {
    let headers: Record<string, string> = {};
    const api = createApiClient({
      baseUrl: 'http://x',
      getToken: () => null,
      fetchFn: (async (_u: string, init: RequestInit) => {
        headers = init.headers as Record<string, string>;
        return reply({});
      }) as unknown as typeof fetch,
    });
    await api.translate('regret');
    expect(headers.authorization).toBeUndefined();
  });

  it('turns an error answer into an ApiError with the server message', async () => {
    const api = createApiClient({ baseUrl: 'http://x', getToken: () => null, fetchFn: (async () => reply({ error: { code: 'email_taken', message: 'Taken.' } }, 409)) as unknown as typeof fetch });
    await expect(api.register('a@b.co', 'password1')).rejects.toMatchObject({ status: 409, code: 'email_taken', message: 'Taken.' });
    await expect(api.register('a@b.co', 'password1')).rejects.toBeInstanceOf(ApiError);
  });

  it('copes with an error answer that is not JSON', async () => {
    const api = createApiClient({ baseUrl: 'http://x', getToken: () => null, fetchFn: (async () => ({ ok: false, status: 502, json: async () => { throw new Error('html'); } })) as unknown as typeof fetch });
    await expect(api.me()).rejects.toMatchObject({ status: 502, code: 'unknown' });
  });

  it('turns a network failure into NetworkError', async () => {
    const api = createApiClient({ baseUrl: 'http://x', getToken: () => null, fetchFn: (async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch });
    await expect(api.me()).rejects.toBeInstanceOf(NetworkError);
  });

  it('builds the pull address', async () => {
    let url = '';
    const api = createApiClient({ baseUrl: 'http://x', getToken: () => 't', fetchFn: (async (u: string) => { url = u; return reply({ records: [], nextAfter: 0, hasMore: false }); }) as unknown as typeof fetch });
    await api.syncPull(7, 100);
    expect(url).toBe('http://x/sync/pull?after=7&limit=100');
  });

  it('gives up after the timeout and says the server was slow', async () => {
    const hang = ((_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener('abort', () => rej(new Error('aborted'))))) as unknown as typeof fetch;
    const api = createApiClient({ baseUrl: 'http://x', getToken: () => null, fetchFn: hang, timeoutMs: 30 });
    await expect(api.me()).rejects.toThrow('took too long');
  });

  it('reports slow requests, then clears the report', async () => {
    const seen: boolean[] = [];
    const late = (async () => { await new Promise((r) => setTimeout(r, 40)); return { ok: true, status: 200, json: async () => ({ user: { id: '1', email: 'a@b.c' } }) }; }) as unknown as typeof fetch;
    await createApiClient({ baseUrl: 'http://x', getToken: () => null, fetchFn: late, slowAfterMs: 10, onSlow: (s) => seen.push(s) }).me();
    expect(seen).toEqual([true, false]);
  });
});
