import express from 'express';
import helmet from 'helmet';
import { Repo } from './repo/types';
import { makeErrorHandler } from './errors';
import { FixedWindowLimiter, rateLimitMiddleware } from './rateLimit';
import { Mailer } from './services/mailer';
import { authRoutes } from './routes/auth';
import { syncRoutes } from './routes/sync';
import { translateRoutes } from './routes/translate';
import { Translator } from './services/translator';

export type AppDeps = {
  repo: Repo;
  translator: Translator;
  jwtSecret: string;
  bcryptCost?: number;
  now?: () => number;
  mailer?: Mailer;
  trustProxy?: boolean | number;
  log?: (...a: unknown[]) => void;
  limits?: { authPerMinute?: number; translatePerMinute?: number; guestTranslationsPerDay?: number };
};

/** Builds the Express app. Everything it needs is passed in, so tests can use fakes. */
export function createApp(deps: AppDeps) {
  const now = deps.now ?? Date.now;
  const bcryptCost = deps.bcryptCost ?? 10;
  const app = express();

  app.disable('x-powered-by');
  if (deps.trustProxy !== undefined) app.set('trust proxy', deps.trustProxy);
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  const authLimiter = new FixedWindowLimiter(deps.limits?.authPerMinute ?? 10, 60_000, now);
  app.use('/auth', rateLimitMiddleware(authLimiter, (req) => `ip:${req.ip}`, 'Too many attempts. Wait a minute and try again.'));
  app.use('/auth', authRoutes({ repo: deps.repo, jwtSecret: deps.jwtSecret, bcryptCost, mailer: deps.mailer, now, log: deps.log ?? console.error }));
  app.use('/sync', syncRoutes({ repo: deps.repo, jwtSecret: deps.jwtSecret, now }));
  app.use(
    '/translate',
    translateRoutes({
      repo: deps.repo,
      translator: deps.translator,
      jwtSecret: deps.jwtSecret,
      now,
      perMinute: deps.limits?.translatePerMinute,
      guestPerDay: deps.limits?.guestTranslationsPerDay,
    }),
  );

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'not_found', message: 'Not found.' } });
  });
  app.use(makeErrorHandler(deps.log ?? console.error));
  return app;
}
