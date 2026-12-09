import * as SQLite from 'expo-sqlite';
import { migrate } from './schema';
import { SqlDb } from './types';

/** Opens (or creates) gist.db on the phone and brings it up to date. */
export async function openDb(): Promise<SqlDb> {
  const db = (await SQLite.openDatabaseAsync('gist.db')) as unknown as SqlDb;
  await db.execAsync('PRAGMA journal_mode = WAL');
  await migrate(db);
  return db;
}
