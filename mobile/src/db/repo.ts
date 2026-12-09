import { AnnotationState, Bookmark, Highlight } from '../annotations/reducer';
import { Book } from '../data/sampleBooks';
import { FlashState } from '../flashcards/reducer';
import { Card } from '../flashcards/scheduler';
import { defaultSettings, ReaderSettings } from '../reader/readerSettings';
import { emptySyncState, SyncState } from '../sync/engine';
import { SqlDb } from './types';

export type LoadedData = {
  books: Book[];
  flash: FlashState;
  annotations: AnnotationState;
  readerSettings: ReaderSettings;
};

type BookRow = { id: string; title: string; author: string; progress: number; cover_color: string; last_read_at: string | null; file_path: string | null; cover_uri: string | null; file_hash: string | null; last_cfi: string | null };
type CardRow = {
  id: string; word: string; translation: string; meaning: string; sentence: string | null; book: string | null;
  ease_factor: number; interval_days: number; repetitions: number; due_date: string; created_at: string; updated_at: string;
};
type BookmarkRow = { id: string; book_id: string; location_key: string; label: string; excerpt: string; created_at: string };
type HighlightRow = { id: string; book_id: string; location_key: string; text: string; color: string; note: string | null; label: string; created_at: string };

export function createRepo(db: SqlDb) {
  // Writes run one at a time, so two saves never overlap inside a transaction.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const next = queue.then(task);
    queue = next.catch(() => undefined);
    return next;
  };

  const replaceAll = (table: string, columns: string[], rows: (string | number | null)[][]) =>
    enqueue(() =>
      db.withTransactionAsync(async () => {
        await db.runAsync(`DELETE FROM ${table}`);
        const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
        for (const r of rows) await db.runAsync(sql, r);
      }),
    );

  return {
    async loadAll(): Promise<LoadedData> {
      const books = (await db.getAllAsync<BookRow>('SELECT * FROM books ORDER BY rowid')).map(
        (r): Book => ({
          id: r.id, title: r.title, author: r.author, progress: r.progress, coverColor: r.cover_color,
          ...(r.last_read_at ? { lastReadAt: r.last_read_at } : {}),
          ...(r.file_path ? { filePath: r.file_path } : {}),
          ...(r.cover_uri ? { coverUri: r.cover_uri } : {}),
          ...(r.file_hash ? { fileHash: r.file_hash } : {}),
          ...(r.last_cfi ? { lastCfi: r.last_cfi } : {}),
        }),
      );
      const cards = (await db.getAllAsync<CardRow>('SELECT * FROM cards ORDER BY rowid')).map(
        (r): Card => ({
          id: r.id, word: r.word, translation: r.translation, meaning: r.meaning,
          ...(r.sentence ? { sentence: r.sentence } : {}),
          ...(r.book ? { book: r.book } : {}),
          easeFactor: r.ease_factor, intervalDays: r.interval_days, repetitions: r.repetitions,
          dueDate: r.due_date, createdAt: r.created_at, updatedAt: r.updated_at,
        }),
      );
      const reviewDates = (await db.getAllAsync<{ day: string }>('SELECT day FROM review_dates ORDER BY day')).map((r) => r.day);
      const bookmarks = (await db.getAllAsync<BookmarkRow>('SELECT * FROM bookmarks ORDER BY rowid')).map(
        (r): Bookmark => ({ id: r.id, bookId: r.book_id, locationKey: r.location_key, label: r.label, excerpt: r.excerpt, createdAt: r.created_at }),
      );
      const highlights = (await db.getAllAsync<HighlightRow>('SELECT * FROM highlights ORDER BY rowid')).map(
        (r): Highlight => ({
          id: r.id, bookId: r.book_id, locationKey: r.location_key, text: r.text, color: r.color,
          ...(r.note ? { note: r.note } : {}),
          label: r.label, createdAt: r.created_at,
        }),
      );
      const s = await db.getAllAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'reader'");
      let readerSettings = defaultSettings;
      if (s[0]) {
        try {
          readerSettings = { ...defaultSettings, ...JSON.parse(s[0].value) }; // new settings added later get their default
        } catch {
          readerSettings = defaultSettings; // damaged value: fall back instead of crashing
        }
      }
      return { books, flash: { cards, reviewDates }, annotations: { bookmarks, highlights }, readerSettings };
    },

    /** Each account has its own queue and cursor. */
    async loadSync(owner: string): Promise<SyncState> {
      const rows = await db.getAllAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [`sync:${owner}`]);
      try {
        return rows[0] ? JSON.parse(rows[0].value) : emptySyncState;
      } catch {
        return emptySyncState;
      }
    },

    /** Whose data is on this phone (an account email), or null when it has only guest data. */
    async loadDataOwner(): Promise<string | null> {
      const rows = await db.getAllAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'dataOwner'");
      return rows[0]?.value ?? null;
    },

    saveDataOwner: (email: string) =>
      enqueue(async () => {
        await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('dataOwner', ?)", [email]);
      }),

    deleteSync: (owner: string) =>
      enqueue(async () => {
        await db.runAsync('DELETE FROM settings WHERE key = ?', [`sync:${owner}`]);
      }),

    saveSync: (owner: string, s: SyncState) =>
      enqueue(async () => {
        await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [`sync:${owner}`, JSON.stringify(s)]);
      }),

    /** Remembers "Continue without account". */
    async loadGuest(): Promise<boolean> {
      const rows = await db.getAllAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'guest'");
      return rows.length > 0;
    },

    saveGuest: () =>
      enqueue(async () => {
        await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('guest', '1')");
      }),

    saveBooks: (books: Book[]) =>
      replaceAll('books', ['id', 'title', 'author', 'progress', 'cover_color', 'last_read_at', 'file_path', 'cover_uri', 'file_hash', 'last_cfi'],
        books.map((b) => [b.id, b.title, b.author, b.progress, b.coverColor, b.lastReadAt ?? null, b.filePath ?? null, b.coverUri ?? null, b.fileHash ?? null, b.lastCfi ?? null])),

    saveFlash: (f: FlashState) =>
      enqueue(() =>
        db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM cards');
          await db.runAsync('DELETE FROM review_dates');
          for (const c of f.cards) {
            await db.runAsync(
              'INSERT INTO cards (id, word, translation, meaning, sentence, book, ease_factor, interval_days, repetitions, due_date, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
              [c.id, c.word, c.translation, c.meaning, c.sentence ?? null, c.book ?? null, c.easeFactor, c.intervalDays, c.repetitions, c.dueDate, c.createdAt, c.updatedAt],
            );
          }
          for (const d of f.reviewDates) await db.runAsync('INSERT INTO review_dates (day) VALUES (?)', [d]);
        }),
      ),

    saveAnnotations: (a: AnnotationState) =>
      enqueue(() =>
        db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM bookmarks');
          await db.runAsync('DELETE FROM highlights');
          for (const b of a.bookmarks) {
            await db.runAsync('INSERT INTO bookmarks (id, book_id, location_key, label, excerpt, created_at) VALUES (?,?,?,?,?,?)',
              [b.id, b.bookId, b.locationKey, b.label, b.excerpt, b.createdAt]);
          }
          for (const h of a.highlights) {
            await db.runAsync('INSERT INTO highlights (id, book_id, location_key, text, color, note, label, created_at) VALUES (?,?,?,?,?,?,?,?)',
              [h.id, h.bookId, h.locationKey, h.text, h.color, h.note ?? null, h.label, h.createdAt]);
          }
        }),
      ),

    saveReaderSettings: (s: ReaderSettings) =>
      enqueue(async () => {
        await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('reader', ?)", [JSON.stringify(s)]);
      }),
  };
}

export type Repo = ReturnType<typeof createRepo>;
