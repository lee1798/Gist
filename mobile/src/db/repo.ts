import { eq, sql } from 'drizzle-orm';
import { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { AnnotationState, Bookmark, Highlight } from '../annotations/reducer';
import { Book } from '../data/sampleBooks';
import { FlashState } from '../flashcards/reducer';
import { Card } from '../flashcards/scheduler';
import { defaultView, LibraryView, parseView } from '../interactors/library/view';
import type { ReadingDay } from '../interactors/stats/summary';
import { defaultSettings, ReaderSettings } from '../reader/readerSettings';
import { emptyShelves, ShelvesState } from '../shelves/reducer';
import { emptySyncState, SyncState } from '../sync/engine';
import { createDrizzle, GistDb } from './drizzleDb';
import * as t from './tables';
import { SqlDb } from './types';

export type LoadedData = {
  books: Book[];
  flash: FlashState;
  annotations: AnnotationState;
  readerSettings: ReaderSettings;
  libraryView: LibraryView;
  readingDays: ReadingDay[];
  shelves: ShelvesState;
};

/** Rows per insert. SQLite allows a limited number of values in one statement (999 on some phones). */
const MAX_VALUES_PER_STATEMENT = 900;

async function insertRows<T extends SQLiteTable>(db: GistDb, table: T, columnCount: number, rows: T['$inferInsert'][]) {
  const size = Math.max(1, Math.floor(MAX_VALUES_PER_STATEMENT / columnCount));
  for (let i = 0; i < rows.length; i += size) await db.insert(table).values(rows.slice(i, i + size));
}

/** Parses a JSON setting, falling back to `fallback` when it is missing or damaged, so a bad value never crashes the app. */
function parseJson<T>(value: string | undefined, fallback: T, read: (raw: unknown) => T): T {
  if (value === undefined) return fallback;
  try {
    return read(JSON.parse(value));
  } catch {
    return fallback;
  }
}

export function createRepo(sqlDb: SqlDb) {
  const db = createDrizzle(sqlDb);

  // Writes run one at a time, so two saves never overlap inside a transaction.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const next = queue.then(task);
    queue = next.catch(() => undefined);
    return next;
  };
  /** Runs several writes as one transaction, in line with the other saves. */
  const inTransaction = (task: () => Promise<void>) => enqueue(() => sqlDb.withTransactionAsync(task));

  const getSetting = async (key: string): Promise<string | undefined> => (await db.select({ value: t.settings.value }).from(t.settings).where(eq(t.settings.key, key)))[0]?.value;
  const setSetting = (key: string, value: string) => db.insert(t.settings).values({ key, value }).onConflictDoUpdate({ target: t.settings.key, set: { value } });

  return {
    async loadAll(): Promise<LoadedData> {
      const rowid = sql`rowid`;
      const books = (await db.select().from(t.books).orderBy(rowid)).map(
        (r): Book => ({
          id: r.id, title: r.title, author: r.author, progress: r.progress, coverColor: r.coverColor,
          ...(r.lastReadAt ? { lastReadAt: r.lastReadAt } : {}),
          ...(r.filePath ? { filePath: r.filePath } : {}),
          ...(r.coverUri ? { coverUri: r.coverUri } : {}),
          ...(r.fileHash ? { fileHash: r.fileHash } : {}),
          ...(r.lastCfi ? { lastCfi: r.lastCfi } : {}),
        }),
      );
      const cards = (await db.select().from(t.cards).orderBy(rowid)).map(
        (r): Card => ({
          id: r.id, word: r.word, translation: r.translation, meaning: r.meaning,
          ...(r.sentence ? { sentence: r.sentence } : {}),
          ...(r.book ? { book: r.book } : {}),
          easeFactor: r.easeFactor, intervalDays: r.intervalDays, repetitions: r.repetitions,
          dueDate: r.dueDate, createdAt: r.createdAt, updatedAt: r.updatedAt,
        }),
      );
      const reviewDates = (await db.select().from(t.reviewDates).orderBy(t.reviewDates.day)).map((r) => r.day);
      const bookmarks = (await db.select().from(t.bookmarks).orderBy(rowid)).map(
        (r): Bookmark => ({ id: r.id, bookId: r.bookId, locationKey: r.locationKey, label: r.label, excerpt: r.excerpt, createdAt: r.createdAt }),
      );
      const highlights = (await db.select().from(t.highlights).orderBy(rowid)).map(
        (r): Highlight => ({
          id: r.id, bookId: r.bookId, locationKey: r.locationKey, text: r.text, color: r.color,
          ...(r.note ? { note: r.note } : {}),
          label: r.label, createdAt: r.createdAt,
        }),
      );
      const readerSettings = parseJson(await getSetting('reader'), defaultSettings, (raw) => ({ ...defaultSettings, ...(raw as object) })); // new settings added later get their default
      const libraryView = parseJson(await getSetting('libraryView'), defaultView, parseView);
      const readingDays = (await db.select().from(t.readingDays).orderBy(t.readingDays.day)).map((r): ReadingDay => ({ day: r.day, seconds: r.seconds, pages: r.pages }));

      const shelfRows = await db.select().from(t.shelves).orderBy(t.shelves.position, t.shelves.id);
      const links = await db.select().from(t.shelfBooks).orderBy(t.shelfBooks.position, t.shelfBooks.bookId);
      const shelves: ShelvesState = {
        shelves: shelfRows.map((s) => ({ id: s.id, name: s.name, bookIds: links.filter((l) => l.shelfId === s.id).map((l) => l.bookId) })),
      };

      return { books, flash: { cards, reviewDates }, annotations: { bookmarks, highlights }, readerSettings, libraryView, readingDays, shelves };
    },

    /** Each account has its own queue and cursor. */
    async loadSync(owner: string): Promise<SyncState> {
      return parseJson(await getSetting(`sync:${owner}`), emptySyncState, (raw) => raw as SyncState);
    },

    /** Whose data is on this phone (an account email), or null when it has only guest data. */
    async loadDataOwner(): Promise<string | null> {
      return (await getSetting('dataOwner')) ?? null;
    },

    saveDataOwner: (email: string) => enqueue(async () => void (await setSetting('dataOwner', email))),

    deleteSync: (owner: string) => enqueue(async () => void (await db.delete(t.settings).where(eq(t.settings.key, `sync:${owner}`)))),

    saveSync: (owner: string, s: SyncState) => enqueue(async () => void (await setSetting(`sync:${owner}`, JSON.stringify(s)))),

    /** Remembers "Continue without account". */
    async loadGuest(): Promise<boolean> {
      return (await getSetting('guest')) !== undefined;
    },

    saveGuest: () => enqueue(async () => void (await setSetting('guest', '1'))),

    saveBooks: (books: Book[]) =>
      inTransaction(async () => {
        await db.delete(t.books);
        await insertRows(db, t.books, 10, books.map((b) => ({
          id: b.id, title: b.title, author: b.author, progress: b.progress, coverColor: b.coverColor, lastReadAt: b.lastReadAt ?? null,
          filePath: b.filePath ?? null, coverUri: b.coverUri ?? null, fileHash: b.fileHash ?? null, lastCfi: b.lastCfi ?? null,
        })));
      }),

    saveFlash: (f: FlashState) =>
      inTransaction(async () => {
        await db.delete(t.cards);
        await db.delete(t.reviewDates);
        await insertRows(db, t.cards, 12, f.cards.map((c) => ({
          id: c.id, word: c.word, translation: c.translation, meaning: c.meaning, sentence: c.sentence ?? null, book: c.book ?? null,
          easeFactor: c.easeFactor, intervalDays: c.intervalDays, repetitions: c.repetitions, dueDate: c.dueDate, createdAt: c.createdAt, updatedAt: c.updatedAt,
        })));
        await insertRows(db, t.reviewDates, 1, f.reviewDates.map((day) => ({ day })));
      }),

    saveAnnotations: (a: AnnotationState) =>
      inTransaction(async () => {
        await db.delete(t.bookmarks);
        await db.delete(t.highlights);
        await insertRows(db, t.bookmarks, 6, a.bookmarks.map((b) => ({ id: b.id, bookId: b.bookId, locationKey: b.locationKey, label: b.label, excerpt: b.excerpt, createdAt: b.createdAt })));
        await insertRows(db, t.highlights, 8, a.highlights.map((h) => ({
          id: h.id, bookId: h.bookId, locationKey: h.locationKey, text: h.text, color: h.color, note: h.note ?? null, label: h.label, createdAt: h.createdAt,
        })));
      }),

    saveReadingDays: (days: ReadingDay[]) =>
      inTransaction(async () => {
        await db.delete(t.readingDays);
        await insertRows(db, t.readingDays, 3, days.map((d) => ({ day: d.day, seconds: d.seconds, pages: d.pages })));
      }),

    saveShelves: (state: ShelvesState) =>
      inTransaction(async () => {
        await db.delete(t.shelves);
        await db.delete(t.shelfBooks);
        await insertRows(db, t.shelves, 3, state.shelves.map((s, position) => ({ id: s.id, name: s.name, position })));
        await insertRows(db, t.shelfBooks, 3, state.shelves.flatMap((s) => s.bookIds.map((bookId, position) => ({ shelfId: s.id, bookId, position }))));
      }),

    saveLibraryView: (v: LibraryView) => enqueue(async () => void (await setSetting('libraryView', JSON.stringify(v)))),

    saveReaderSettings: (s: ReaderSettings) => enqueue(async () => void (await setSetting('reader', JSON.stringify(s)))),
  };
}

export type Repo = ReturnType<typeof createRepo>;
export { emptyShelves };
