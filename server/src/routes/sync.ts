import { Router } from 'express';
import { z } from 'zod';
import { authenticate, tokenRevoked } from '../auth/middleware';
import { HttpError, parse } from '../errors';
import { Repo, SyncKind } from '../repo/types';

const kinds = ['progress', 'bookmark', 'highlight', 'flashcard', 'settings'] as const;
const MAX_BATCH = 500;
const MAX_DATA_CHARS = 20_000;
const DAY_MS = 24 * 60 * 60 * 1000;

const isoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)) && /^\d{4}-\d{2}-\d{2}T/.test(s), 'Use an ISO date like 2026-12-06T10:00:00Z.');

const recordSchema = z.object({
  id: z.string().min(1).max(100).regex(/^[A-Za-z0-9_.:|-]+$/, 'The id can only use letters, numbers and _ . : | -'),
  kind: z.enum(kinds),
  updatedAt: isoDate,
  deletedAt: isoDate.nullable().optional(),
  data: z.record(z.string(), z.unknown()).refine((d) => JSON.stringify(d).length <= MAX_DATA_CHARS, `The data is too large (limit ${MAX_DATA_CHARS} characters).`),
});

const pushSchema = z.object({ records: z.array(recordSchema).min(1, 'Send at least one record.').max(MAX_BATCH, `Send at most ${MAX_BATCH} records at a time.`) });

const pullSchema = z.object({
  after: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
});

type Deps = { repo: Repo; jwtSecret: string; now: () => number };

/**
 * Sync rules (see the build guide): the newest updatedAt wins, deletions are soft,
 * and every accepted change gets the next seq number so a device can ask "what changed after seq N?".
 */
export function syncRoutes({ repo, jwtSecret, now }: Deps) {
  const r = Router();
  r.use(authenticate(jwtSecret, true));
  // A token outlives a deleted account, so check the account still exists.
  r.use(async (req, _res, next) => {
    try {
      const user = await repo.findUserById(req.userId!);
      next(user && !tokenRevoked(user, req.tokenIssuedAt) ? undefined : new HttpError(401, 'unauthorized', 'Please sign in again.'));
    } catch (e) {
      next(e);
    }
  });

  r.post('/push', async (req, res, next) => {
    try {
      const { records } = parse(pushSchema, req.body);
      const userId = req.userId!;
      const applied: string[] = [];
      const rejected: { id: string; reason: 'stale' | 'future_timestamp' }[] = [];

      for (const rec of records) {
        const updated = Date.parse(rec.updatedAt);
        if (updated > now() + DAY_MS) {
          rejected.push({ id: rec.id, reason: 'future_timestamp' });
          continue;
        }
        const existing = await repo.getSyncRow(userId, rec.id);
        if (existing && Date.parse(existing.updatedAt) >= updated) {
          rejected.push({ id: rec.id, reason: 'stale' });
          continue;
        }
        await repo.upsertSyncRow({
          userId,
          id: rec.id,
          kind: rec.kind as SyncKind,
          updatedAt: new Date(updated).toISOString(),
          deletedAt: rec.deletedAt ? new Date(Date.parse(rec.deletedAt)).toISOString() : null,
          data: rec.data,
        });
        applied.push(rec.id);
      }
      res.json({ applied, rejected, serverTime: new Date(now()).toISOString() });
    } catch (e) {
      next(e);
    }
  });

  r.get('/pull', async (req, res, next) => {
    try {
      const { after, limit } = parse(pullSchema, req.query);
      const rows = await repo.listSyncRows(req.userId!, after, limit + 1);
      const hasMore = rows.length > limit;
      const page = rows.slice(0, limit);
      res.json({
        records: page.map((x) => ({ id: x.id, kind: x.kind, updatedAt: x.updatedAt, deletedAt: x.deletedAt, data: x.data, seq: x.seq })),
        nextAfter: page.length ? page[page.length - 1].seq : after,
        hasMore,
      });
    } catch (e) {
      next(e);
    }
  });

  return r;
}
