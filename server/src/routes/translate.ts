import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/middleware';
import { HttpError, parse } from '../errors';
import { FixedWindowLimiter, rateLimitMiddleware } from '../rateLimit';
import { Repo } from '../repo/types';
import { resultSchema, Translator } from '../services/translator';

const bodySchema = z.object({
  word: z.string().trim().min(1, 'Send a word.').max(80, 'That is too long.').regex(/^[A-Za-z][A-Za-z'’-]*( [A-Za-z][A-Za-z'’-]*){0,5}$/, 'Send an English word or a short phrase of up to six words.'),
  sentence: z.string().max(300, 'The sentence is too long.').optional(),
});

type Deps = {
  repo: Repo;
  translator: Translator;
  jwtSecret: string;
  now: () => number;
  perMinute?: number;
  guestPerDay?: number;
};

export function translateRoutes({ repo, translator, jwtSecret, now, perMinute = 30, guestPerDay = 30 }: Deps) {
  const r = Router();
  const minute = new FixedWindowLimiter(perMinute, 60_000, now);
  const guestDay = new FixedWindowLimiter(guestPerDay, 24 * 60 * 60_000, now);
  const keyOf = (req: { userId?: string; ip?: string }) => req.userId ?? `ip:${req.ip}`;

  r.use(authenticate(jwtSecret, false));
  r.use(rateLimitMiddleware(minute, keyOf, 'Too many translations. Wait a moment and try again.'));

  r.post('/', async (req, res, next) => {
    try {
      const { word, sentence } = parse(bodySchema, req.body);
      const key = word.toLowerCase().replace(/\s+/g, ' ').replace(/’/g, "'");

      const cached = await repo.getTranslation(key);
      if (cached) {
        res.json({ word, translation: cached.translation, meaning: cached.meaning, pos: cached.pos, cached: true });
        return;
      }

      // Only real translations (which cost money) count towards a guest's daily limit.
      if (!req.userId && !guestDay.hit(keyOf(req)).allowed) {
        throw new HttpError(429, 'daily_limit', 'You have used your 30 free translations for today. Sign in for more.');
      }

      let result;
      try {
        result = resultSchema.parse(await translator.translate(key, sentence));
      } catch {
        throw new HttpError(502, 'translation_failed', 'Could not translate this word right now. Try again in a moment.');
      }
      await repo.saveTranslation({ word: key, ...result });
      res.json({ word, ...result, cached: false });
    } catch (e) {
      next(e);
    }
  });

  return r;
}
