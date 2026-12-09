import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, tokenRevoked } from '../auth/middleware';
import { signToken } from '../auth/tokens';
import { HttpError, parse } from '../errors';
import { Mailer } from '../services/mailer';
import { EmailTakenError, Repo } from '../repo/types';

const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.')),
  password: z.string().min(8, 'Use at least 8 characters.').max(128, 'Use at most 128 characters.'),
});

type Deps = { repo: Repo; jwtSecret: string; bcryptCost: number; mailer?: Mailer; now: () => number; log: (...a: unknown[]) => void };

export function authRoutes({ repo, jwtSecret, bcryptCost, mailer, now, log }: Deps) {
  const r = Router();
  // Compared against when the email is unknown, so the response time does not reveal which emails exist.
  const dummyHash = bcrypt.hashSync('not-a-real-password', bcryptCost);

  r.post('/register', async (req, res, next) => {
    try {
      const { email, password } = parse(credentials, req.body);
      const passwordHash = await bcrypt.hash(password, bcryptCost);
      let user;
      try {
        user = await repo.createUser({ email, passwordHash });
      } catch (e) {
        if (e instanceof EmailTakenError) throw new HttpError(409, 'email_taken', 'An account with this email already exists.');
        throw e;
      }
      res.status(201).json({ token: signToken(jwtSecret, user.id), user: { id: user.id, email: user.email } });
    } catch (e) {
      next(e);
    }
  });

  r.post('/login', async (req, res, next) => {
    try {
      const { email, password } = parse(credentials, req.body);
      const user = await repo.findUserByEmail(email);
      const ok = await bcrypt.compare(password, user ? user.passwordHash : dummyHash);
      if (!user || !ok) throw new HttpError(401, 'invalid_credentials', 'The email or password is not right.');
      res.json({ token: signToken(jwtSecret, user.id), user: { id: user.id, email: user.email } });
    } catch (e) {
      next(e);
    }
  });

  r.post('/forgot', async (req, res, next) => {
    try {
      const { email } = parse(credentials.pick({ email: true }), req.body);
      if (!mailer) throw new HttpError(503, 'unavailable', 'Password reset is not set up yet.');
      // Answer first: the reply and its timing are the same whether or not the account exists.
      res.json({ ok: true });
      void (async () => {
        const user = await repo.findUserByEmail(email);
        if (!user) return;
        const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
        await repo.setReset(user.id, { hash: await bcrypt.hash(code, bcryptCost), expiresAt: now() + 15 * 60_000, attempts: 0 });
        await mailer(email, 'Your Gist reset code', `Your code is ${code}. It works for 15 minutes. If you did not ask for it, ignore this email.`);
      })().catch((e) => log('Reset email failed', e));
    } catch (e) {
      next(e);
    }
  });

  r.post('/reset', async (req, res, next) => {
    try {
      const { email, password, code } = parse(credentials.extend({ code: z.string().regex(/^\d{6}$/, 'The code has 6 digits.') }), req.body);
      const user = await repo.findUserByEmail(email);
      const reset = user ? await repo.countResetTry(user.id) : null;
      const usable = reset && reset.attempts <= 5 && reset.expiresAt > now();
      const match = await bcrypt.compare(code, usable ? reset.hash : dummyHash);
      if (!user || !usable || !match) throw new HttpError(400, 'bad_code', 'That code is wrong or has expired.');
      await repo.setPassword(user.id, await bcrypt.hash(password, bcryptCost));
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  });

  r.get('/me', authenticate(jwtSecret, true), async (req, res, next) => {
    try {
      const user = await repo.findUserById(req.userId!);
      if (!user || tokenRevoked(user, req.tokenIssuedAt)) throw new HttpError(401, 'unauthorized', 'Please sign in again.');
      res.json({ user: { id: user.id, email: user.email } });
    } catch (e) {
      next(e);
    }
  });

  r.get('/export', authenticate(jwtSecret, true), async (req, res, next) => {
    try {
      const user = await repo.findUserById(req.userId!);
      if (!user || tokenRevoked(user, req.tokenIssuedAt)) throw new HttpError(401, 'unauthorized', 'Please sign in again.');
      const rows = await repo.listSyncRows(user.id, 0, 100_000);
      const records = rows.filter((x) => !x.deletedAt).map(({ kind, updatedAt, data }) => ({ kind, updatedAt, data }));
      res.json({ email: user.email, createdAt: user.createdAt, records });
    } catch (e) {
      next(e);
    }
  });

  r.post('/delete', authenticate(jwtSecret, true), async (req, res, next) => {
    try {
      const { password } = parse(z.object({ password: z.string().min(1).max(128) }), req.body);
      const user = await repo.findUserById(req.userId!);
      if (!user) throw new HttpError(401, 'unauthorized', 'Please sign in again.');
      // 403, not 401: a mistyped password must not sign the app out.
      if (!(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(403, 'wrong_password', 'The password is not right.');
      await repo.deleteUser(user.id);
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  });

  return r;
}
