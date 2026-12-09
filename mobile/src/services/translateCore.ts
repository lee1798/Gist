import { ApiError, NetworkError, TranslateResult } from '../api/client';

export type Translation = {
  word: string;
  translation: string; // Tamil
  meaning: string; // short English meaning
  pos?: string;
};

export type TranslateDeps = {
  api: { translate(word: string, sentence?: string): Promise<TranslateResult> } | null; // null = no server set up
  demo: (word: string) => Omit<Translation, 'word'> | undefined;
  demoDelayMs?: number;
};

/**
 * Builds the translate function. With a server it asks the server; if the phone is offline it falls back
 * to the small built-in dictionary. It throws Error with one of: OFFLINE, NOT_FOUND, LIMIT, FAILED.
 */
export function createTranslate({ api, demo, demoDelayMs = 700 }: TranslateDeps) {
  const cache = new Map<string, Translation>();
  const remember = (raw: string, t: Omit<Translation, 'word'>) => {
    const result = { word: raw, ...t };
    cache.set(raw.toLowerCase(), result);
    return result;
  };
  const demoHit = (word: string) => demo(word) ?? demo(word.replace(/s$/, ''));

  return async function translateWord(raw: string, sentence?: string): Promise<Translation> {
    const word = raw.toLowerCase();
    const hit = cache.get(word);
    if (hit) return hit;

    if (api) {
      try {
        const r = await api.translate(raw, sentence?.slice(0, 300));
        return remember(raw, { translation: r.translation, meaning: r.meaning, pos: r.pos });
      } catch (e) {
        if (e instanceof NetworkError) {
          const d = demoHit(word);
          if (d) return remember(raw, d);
          throw new Error('OFFLINE');
        }
        if (e instanceof ApiError) {
          if (e.status === 429 && e.code === 'daily_limit') throw new Error('LIMIT');
          if (e.status === 429) throw new Error('FAILED');
          if (e.status === 400) throw new Error('NOT_FOUND'); // not a word the server accepts
          throw new Error('FAILED');
        }
        throw new Error('FAILED');
      }
    }

    if (demoDelayMs) await new Promise<void>((r) => setTimeout(() => r(), demoDelayMs));
    const d = demoHit(word);
    if (!d) throw new Error('NOT_FOUND');
    return remember(raw, d);
  };
}
