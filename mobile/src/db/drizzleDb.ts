import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { SqlDb, SqlValue } from './types';

/**
 * Drizzle on top of Gist's small SqlDb adapter, so the same typed queries run on the phone (expo-sqlite)
 * and in tests (better-sqlite3). Transactions stay with SqlDb.withTransactionAsync: the repo wraps its
 * Drizzle calls in it, and its write queue keeps two saves from overlapping.
 */
export function createDrizzle(db: SqlDb) {
  return drizzle(async (sql, params, method) => {
    if (method === 'run') {
      await db.runAsync(sql, params as SqlValue[]);
      return { rows: [] };
    }
    // Drizzle reads each row as a list of values in the order it asked for the columns.
    const rows = await db.getAllAsync<Record<string, SqlValue>>(sql, params as SqlValue[]);
    const lists = rows.map((r) => Object.values(r));
    return { rows: method === 'get' ? (lists[0] ?? []) : lists };
  });
}

export type GistDb = ReturnType<typeof createDrizzle>;
