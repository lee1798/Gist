import Database from 'better-sqlite3';
import { createRepo } from './repo';
import { getVersion, migrate, migrations } from './schema';
import { SqlDb, SqlValue } from './types';
import { Card } from '../flashcards/scheduler';
import { defaultSettings } from '../reader/readerSettings';

/** Real SQL in memory, shaped like expo-sqlite, so the tests use the same queries as the app. */
function memoryDb(): SqlDb {
  const raw = new Database(':memory:');
  return {
    async execAsync(sql) {
      raw.exec(sql);
    },
    async runAsync(sql, params: SqlValue[] = []) {
      return raw.prepare(sql).run(...params);
    },
    async getAllAsync<T>(sql: string, params: SqlValue[] = []) {
      return raw.prepare(sql).all(...params) as T[];
    },
    async withTransactionAsync(task) {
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
}

const card = (over: Partial<Card> = {}): Card => ({
  id: 'regret-2026-12-08', word: 'regret', translation: 'வருத்தம்', meaning: 'A feeling of sadness.',
  easeFactor: 2.5, intervalDays: 1, repetitions: 1, dueDate: '2026-12-09', createdAt: '2026-12-08', updatedAt: '2026-12-08', ...over,
});

async function setup() {
  const db = memoryDb();
  await migrate(db);
  return { db, repo: createRepo(db) };
}

describe('migrate', () => {
  it('creates the tables and sets the version', async () => {
    const db = memoryDb();
    await migrate(db);
    expect(await getVersion(db)).toBe(migrations.length);
  });
  it('can run twice without error', async () => {
    const db = memoryDb();
    await migrate(db);
    await migrate(db);
    expect(await getVersion(db)).toBe(migrations.length);
  });
});

describe('repo', () => {
  it('starts empty with default settings', async () => {
    const { repo } = await setup();
    const d = await repo.loadAll();
    expect(d.books).toEqual([]);
    expect(d.flash).toEqual({ cards: [], reviewDates: [] });
    expect(d.annotations).toEqual({ bookmarks: [], highlights: [] });
    expect(d.readerSettings).toEqual(defaultSettings);
  });

  it('saves and loads books, keeping order and the optional date', async () => {
    const { repo } = await setup();
    const books = [
      { id: 'b2', title: 'Two', author: 'B', progress: 0.5, coverColor: '#111111', lastReadAt: '2026-12-01' },
      { id: 'b1', title: 'One', author: 'A', progress: 0, coverColor: '#222222' },
    ];
    await repo.saveBooks(books);
    expect((await repo.loadAll()).books).toEqual(books);
  });

  it('keeps the file path, cover and hash of an imported book', async () => {
    const { repo } = await setup();
    const b = { id: 'bk-1', title: 'T', author: 'A', progress: 0, coverColor: '#7A2E8E', filePath: 'file:///books/bk-1.epub', coverUri: 'file:///covers/bk-1.jpg', fileHash: 'abc123', lastCfi: 'epubcfi(/6/4!/4/2)' };
    await repo.saveBooks([b]);
    expect((await repo.loadAll()).books).toEqual([b]);
  });

  it('upgrades a version 1 database without losing books', async () => {
    const db = memoryDb();
    await db.withTransactionAsync(async () => { await db.execAsync(migrations[0]); });
    await db.execAsync('PRAGMA user_version = 1');
    await db.runAsync("INSERT INTO books (id, title, author, progress, cover_color) VALUES ('old', 'Old', 'A', 0.5, '#000000')");
    await migrate(db);
    expect(await getVersion(db)).toBe(migrations.length);
    expect((await createRepo(db).loadAll()).books).toEqual([{ id: 'old', title: 'Old', author: 'A', progress: 0.5, coverColor: '#000000' }]);
  });

  it('removing a book removes its row', async () => {
    const { repo } = await setup();
    const a = { id: 'a', title: 'A', author: 'x', progress: 0, coverColor: '#000000' };
    const b = { id: 'b', title: 'B', author: 'x', progress: 0, coverColor: '#000000' };
    await repo.saveBooks([a, b]);
    await repo.saveBooks([b]);
    expect((await repo.loadAll()).books).toEqual([b]);
  });

  it('saves and loads cards and review days, with and without optional fields', async () => {
    const { repo } = await setup();
    const cards = [card(), card({ id: 'dawn-1', word: 'dawn', sentence: 'At dawn.', book: 'The Quiet Harbour' })];
    await repo.saveFlash({ cards, reviewDates: ['2026-12-07', '2026-12-08'] });
    const d = await repo.loadAll();
    expect(d.flash.cards).toEqual(cards);
    expect(d.flash.reviewDates).toEqual(['2026-12-07', '2026-12-08']);
  });

  it('keeps Tamil text exactly', async () => {
    const { repo } = await setup();
    await repo.saveFlash({ cards: [card({ translation: 'துறைமுகம்' })], reviewDates: [] });
    expect((await repo.loadAll()).flash.cards[0].translation).toBe('துறைமுகம்');
  });

  it('saves and loads bookmarks and highlights', async () => {
    const { repo } = await setup();
    const annotations = {
      bookmarks: [{ id: 'bm-1-3', bookId: '1', locationKey: '3', label: 'Chapter 1', excerpt: 'It began…', createdAt: '2026-12-08' }],
      highlights: [
        { id: 'hl-1-5', bookId: '1', locationKey: '5', text: 'regret', color: '#F9B4CC', note: 'nice word', label: 'Chapter 1', createdAt: '2026-12-08' },
        { id: 'hl-1-6', bookId: '1', locationKey: '6', text: 'dawn', color: '#E0C3F0', label: 'Chapter 1', createdAt: '2026-12-08' },
      ],
    };
    await repo.saveAnnotations(annotations);
    expect((await repo.loadAll()).annotations).toEqual(annotations);
  });

  it('saves reader settings and fills in settings added in a later version', async () => {
    const { db, repo } = await setup();
    await repo.saveReaderSettings({ ...defaultSettings, align: 'justify', size: 0.8 });
    expect((await repo.loadAll()).readerSettings).toMatchObject({ align: 'justify', size: 0.8, font: defaultSettings.font });
    await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('reader', ?)", [JSON.stringify({ align: 'justify' })]);
    expect((await repo.loadAll()).readerSettings).toEqual({ ...defaultSettings, align: 'justify' });
  });

  it('falls back to defaults when the saved settings are damaged', async () => {
    const { db, repo } = await setup();
    await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('reader', ?)", ['{not json']);
    expect((await repo.loadAll()).readerSettings).toEqual(defaultSettings);
  });

  it('a failed save changes nothing (the transaction rolls back)', async () => {
    const { repo } = await setup();
    const good = [card()];
    await repo.saveFlash({ cards: good, reviewDates: [] });
    const dup = [card({ id: 'x' }), card({ id: 'x' })]; // same primary key twice
    await expect(repo.saveFlash({ cards: dup, reviewDates: [] })).rejects.toThrow();
    expect((await repo.loadAll()).flash.cards).toEqual(good);
  });

  it('saves made one after another end up in order', async () => {
    const { repo } = await setup();
    const p1 = repo.saveBooks([{ id: 'a', title: 'A', author: 'x', progress: 0, coverColor: '#000000' }]);
    const p2 = repo.saveBooks([{ id: 'b', title: 'B', author: 'x', progress: 0, coverColor: '#000000' }]);
    await Promise.all([p1, p2]);
    expect((await repo.loadAll()).books.map((b) => b.id)).toEqual(['b']);
  });

  it('remembers whose data is on the phone', async () => {
    const { repo } = await setup();
    expect(await repo.loadDataOwner()).toBeNull();
    await repo.saveDataOwner('a@x.com');
    expect(await repo.loadDataOwner()).toBe('a@x.com');
    await repo.saveDataOwner('b@x.com');
    expect(await repo.loadDataOwner()).toBe('b@x.com');
  });
  it('deletes one account\'s sync state and leaves the others', async () => {
    const { repo } = await setup();
    const s = { cursor: 7, records: {}, dirty: [] };
    await repo.saveSync('a@x.com', s);
    await repo.saveSync('b@x.com', s);
    await repo.deleteSync('a@x.com');
    expect((await repo.loadSync('a@x.com')).cursor).toBe(0);
    expect((await repo.loadSync('b@x.com')).cursor).toBe(7);
  });
});
