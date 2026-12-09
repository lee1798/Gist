import request from 'supertest';
import { createApp, AppDeps } from '../src/app';
import { MemoryRepo } from '../src/repo/memory';
import { TranslationResult, Translator, TranslatorError } from '../src/services/translator';

export const SECRET = 's'.repeat(32);

export function setup(over: Partial<AppDeps> = {}) {
  const repo = new MemoryRepo();
  let t = Date.UTC(2026, 11, 6, 10, 0, 0);
  const clock = { now: () => t, advance: (ms: number) => { t += ms; } };
  const behavior: { fail: boolean; result: unknown } = { fail: false, result: undefined };
  const calls: string[] = [];
  const translator: Translator = {
    async translate(word: string): Promise<TranslationResult> {
      calls.push(word);
      if (behavior.fail) throw new TranslatorError('upstream down');
      return (behavior.result ?? { translation: 'வருத்தம்', meaning: 'A feeling of sadness.', pos: 'noun' }) as TranslationResult;
    },
  };
  const app = createApp({
    repo,
    translator,
    jwtSecret: SECRET,
    bcryptCost: 4,
    now: clock.now,
    log: () => {},
    limits: { authPerMinute: 1000 },
    ...over,
  });
  return { app, repo, clock, behavior, calls };
}

export async function registerUser(app: ReturnType<typeof createApp>, email = 'a@example.com', password = 'password1') {
  const res = await request(app).post('/auth/register').send({ email, password });
  return { token: res.body.token as string, id: res.body.user?.id as string, res };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
