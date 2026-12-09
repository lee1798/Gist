import { ApiError, NetworkError } from '../api/client';
import { createTranslate } from './translateCore';

const demo = (w: string) => (w === 'lamp' ? { translation: 'விளக்கு', meaning: 'A device that gives light.' } : undefined);
const result = { word: 'harbour', translation: 'துறைமுகம்', meaning: 'A sheltered place.', pos: 'noun', cached: false };

describe('createTranslate with a server', () => {
  it('uses the server answer and sends the sentence', async () => {
    const api = { translate: jest.fn(async () => result) };
    const t = createTranslate({ api, demo, demoDelayMs: 0 });
    expect(await t('Harbour', 'The harbour was quiet.')).toMatchObject({ word: 'Harbour', translation: 'துறைமுகம்' });
    expect(api.translate).toHaveBeenCalledWith('Harbour', 'The harbour was quiet.');
  });
  it('remembers words, so the server is asked once', async () => {
    const api = { translate: jest.fn(async () => result) };
    const t = createTranslate({ api, demo, demoDelayMs: 0 });
    await t('harbour');
    await t('HARBOUR');
    expect(api.translate).toHaveBeenCalledTimes(1);
  });
  it('trims a long sentence to what the server accepts', async () => {
    const api = { translate: jest.fn(async () => result) };
    await createTranslate({ api, demo, demoDelayMs: 0 })('harbour', 'x'.repeat(500));
    expect((api.translate.mock.calls[0] as unknown[])[1]).toHaveLength(300);
  });
  it('offline: uses the built-in dictionary when it has the word, otherwise OFFLINE', async () => {
    const api = { translate: jest.fn(async () => { throw new NetworkError('x'); }) };
    const t = createTranslate({ api, demo, demoDelayMs: 0 });
    expect((await t('lamp')).translation).toBe('விளக்கு');
    await expect(t('harbour')).rejects.toThrow('OFFLINE');
  });
  it('maps server errors to LIMIT, NOT_FOUND and FAILED', async () => {
    const make = (status: number, code: string) => createTranslate({ api: { translate: async () => { throw new ApiError(status, code, 'm'); } }, demo, demoDelayMs: 0 });
    await expect(make(429, 'daily_limit')('a')).rejects.toThrow('LIMIT');
    await expect(make(429, 'rate_limited')('a')).rejects.toThrow('FAILED');
    await expect(make(400, 'invalid_request')('a')).rejects.toThrow('NOT_FOUND');
    await expect(make(502, 'translation_failed')('a')).rejects.toThrow('FAILED');
  });
});

describe('createTranslate without a server (demo)', () => {
  const t = createTranslate({ api: null, demo, demoDelayMs: 0 });
  it('answers from the dictionary, also for plurals', async () => {
    expect((await t('lamp')).translation).toBe('விளக்கு');
    expect((await t('lamps')).translation).toBe('விளக்கு');
  });
  it('throws NOT_FOUND for unknown words', async () => {
    await expect(t('zebra')).rejects.toThrow('NOT_FOUND');
  });
});
