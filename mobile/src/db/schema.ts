import { SqlDb } from './types';

/** Each entry upgrades the database by one version. Never edit an old entry: add a new one. */
export const migrations: string[] = [
  // v1: data that must survive closing the app
  `
  CREATE TABLE books (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    progress REAL NOT NULL DEFAULT 0,
    cover_color TEXT NOT NULL,
    last_read_at TEXT
  );
  CREATE TABLE cards (
    id TEXT PRIMARY KEY NOT NULL,
    word TEXT NOT NULL,
    translation TEXT NOT NULL,
    meaning TEXT NOT NULL,
    sentence TEXT,
    book TEXT,
    ease_factor REAL NOT NULL,
    interval_days INTEGER NOT NULL,
    repetitions INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE review_dates (day TEXT PRIMARY KEY NOT NULL);
  CREATE TABLE bookmarks (
    id TEXT PRIMARY KEY NOT NULL,
    book_id TEXT NOT NULL,
    location_key TEXT NOT NULL,
    label TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE highlights (
    id TEXT PRIMARY KEY NOT NULL,
    book_id TEXT NOT NULL,
    location_key TEXT NOT NULL,
    text TEXT NOT NULL,
    color TEXT NOT NULL,
    note TEXT,
    label TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `,
  // v2: imported EPUB files
  `
  ALTER TABLE books ADD COLUMN file_path TEXT;
  ALTER TABLE books ADD COLUMN cover_uri TEXT;
  ALTER TABLE books ADD COLUMN file_hash TEXT;
  `,
  // v3: resume reading where you stopped
  `ALTER TABLE books ADD COLUMN last_cfi TEXT;`,
  // v4: reading time and pages per day, for the statistics screen
  `CREATE TABLE reading_days (day TEXT PRIMARY KEY NOT NULL, seconds INTEGER NOT NULL DEFAULT 0, pages INTEGER NOT NULL DEFAULT 0);`,
  // v5: shelves (named groups of books). A book can be on several shelves.
  `
  CREATE TABLE shelves (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE shelf_books (
    shelf_id TEXT NOT NULL,
    book_id TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (shelf_id, book_id)
  );
  `,
];

export async function getVersion(db: SqlDb): Promise<number> {
  const rows = await db.getAllAsync<{ user_version: number }>('PRAGMA user_version');
  return rows[0]?.user_version ?? 0;
}

/** Brings the database up to date. Safe to run on every start. */
export async function migrate(db: SqlDb): Promise<void> {
  const current = await getVersion(db);
  for (let v = current; v < migrations.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[v]);
    });
    await db.execAsync(`PRAGMA user_version = ${v + 1}`);
  }
}
