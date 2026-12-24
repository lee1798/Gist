import Database from 'better-sqlite3';
import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { migrate } from './schema';
import { allTables } from './tables';
import { SqlDb, SqlValue } from './types';

// The typed table descriptions must match what the migrations really create.
function memoryDb(): { sql: SqlDb; raw: Database.Database } {
  const raw = new Database(':memory:');
  const sql: SqlDb = {
    execAsync: async (s) => void raw.exec(s),
    runAsync: async (s, p: SqlValue[] = []) => raw.prepare(s).run(...p),
    getAllAsync: async <T,>(s: string, p: SqlValue[] = []) => raw.prepare(s).all(...p) as T[],
    withTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return { sql, raw };
}

type Info = { name: string; type: string; notnull: number; pk: number };

describe('tables.ts matches the migrated database', () => {
  const { sql, raw } = memoryDb();
  beforeAll(() => migrate(sql));

  it('has a description for every table the migrations create, and no extra', () => {
    const real = (raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((r) => r.name).sort();
    const described = Object.values(allTables).map((t) => getTableConfig(t).name).sort();
    expect(described).toEqual(real);
  });

  for (const [key, table] of Object.entries(allTables)) {
    it(`${key}: same columns, types, required flags and keys`, () => {
      const cfg = getTableConfig(table);
      const info = raw.prepare(`PRAGMA table_info(${cfg.name})`).all() as Info[];
      const real = info.map((c) => ({ name: c.name, type: c.type.toLowerCase(), notNull: c.notnull === 1, key: c.pk > 0 })).sort((a, b) => a.name.localeCompare(b.name));
      const compositeKey = new Set(cfg.primaryKeys.flatMap((k) => k.columns.map((c) => c.name)));
      const described = cfg.columns
        .map((c) => ({ name: c.name, type: c.getSQLType(), notNull: c.notNull, key: c.primary || compositeKey.has(c.name) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      expect(described).toEqual(real);
    });
  }
});
