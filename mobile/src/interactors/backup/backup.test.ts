import type { AppData } from '../../sync/records';
import type { Card } from '../../flashcards/scheduler';
import { defaultSettings } from '../../reader/readerSettings';
import { backupErrorMessage, backupFileName, BackupError, buildBackup, describeBackup, mergeBackup, parseBackup, restoreSummary, sanitizeSettings, serializeBackup, MAX_BACKUP_CHARS } from './backup';
import { BACKUP_VERSION } from './schema';
import { exportBackup, hasAnythingToBackUp, readBackupFile } from './flows';

const card = (id: string, word: string, o: Partial<Card> = {}): Card => ({ id, word, translation: 't', meaning: 'm', easeFactor: 2.5, intervalDays: 1, repetitions: 1, dueDate: '2026-12-16', createdAt: '2026-12-01', updatedAt: '2026-12-01', ...o });
const hl = (id: string, bookId: string, loc: string) => ({ id, bookId, locationKey: loc, text: 'x', color: '#F9B4CC', label: 'Ch', createdAt: '2026-12-01' });
const bm = (id: string, bookId: string, loc: string) => ({ id, bookId, locationKey: loc, label: 'Ch', excerpt: '10%', createdAt: '2026-12-01' });
const data = (o: Partial<AppData> = {}): AppData => ({
  books: [], flash: { cards: [], reviewDates: [] }, annotations: { highlights: [], bookmarks: [] }, settings: defaultSettings, ...o,
});
const NOW = new Date('2026-12-15T10:30:00.000Z');

const full = (): AppData =>
  data({
    books: [
      { id: 'b1', title: 'Tea', author: 'A', progress: 0.5, coverColor: '#000', lastReadAt: '2026-12-10', fileHash: 'h1', lastCfi: 'cfi-1', filePath: 'file:///x/b1.epub', coverUri: 'file:///x/b1.jpg' },
      { id: 'b2', title: 'Rain', author: 'B', progress: 0, coverColor: '#111', fileHash: 'h2' },
    ],
    flash: { cards: [card('c1', 'harbour'), card('c2', 'quiet')], reviewDates: ['2026-12-01', '2026-12-02'] },
    annotations: { highlights: [hl('h1', 'b1', 'loc1')], bookmarks: [bm('m1', 'b1', 'loc2')] },
    settings: { ...defaultSettings, theme: 'sepia', size: 0.7 },
  });

describe('buildBackup', () => {
  it('keeps the reader\'s work and leaves out this phone\'s file paths', () => {
    const b = buildBackup(full(), { now: NOW, appVersion: '1.0.0' });
    expect(b).toMatchObject({ kind: 'gist-backup', version: BACKUP_VERSION, createdAt: '2026-12-15T10:30:00.000Z', appVersion: '1.0.0' });
    expect(b.books[0]).toEqual({ id: 'b1', title: 'Tea', author: 'A', progress: 0.5, coverColor: '#000', lastReadAt: '2026-12-10', fileHash: 'h1', lastCfi: 'cfi-1' });
    expect(JSON.stringify(b)).not.toMatch(/filePath|coverUri|file:\/\//);
    expect(b.cards).toHaveLength(2);
    expect(b.reviewDates).toEqual(['2026-12-01', '2026-12-02']);
    expect(b.highlights).toHaveLength(1);
    expect(b.bookmarks).toHaveLength(1);
    expect(b.readerSettings).toMatchObject({ theme: 'sepia', size: 0.7 });
  });
  it('writes review days in order', () => {
    const d = full();
    d.flash.reviewDates = ['2026-12-03', '2026-12-01'];
    expect(buildBackup(d, { now: NOW }).reviewDates).toEqual(['2026-12-01', '2026-12-03']);
  });
  it('is a copy: changing the backup does not change the app\'s data', () => {
    const d = full();
    const b = buildBackup(d, { now: NOW });
    b.cards[0].word = 'changed';
    expect(d.flash.cards[0].word).toBe('harbour');
  });
  it('names the file by day', () => expect(backupFileName(NOW)).toBe('gist-backup-2026-12-15.json'));
});

describe('parseBackup', () => {
  const good = () => serializeBackup(buildBackup(full(), { now: NOW }));
  it('reads back exactly what was written', () => {
    const b = parseBackup(good());
    expect(b).toEqual(buildBackup(full(), { now: NOW }));
  });
  it('refuses text that is not JSON', () => expect(() => parseBackup('hello')).toThrow(expect.objectContaining({ code: 'not-json' })));
  it('refuses JSON that is not a Gist backup', () => {
    expect(() => parseBackup('{"a":1}')).toThrow(expect.objectContaining({ code: 'not-gist-backup' }));
    expect(() => parseBackup('[]')).toThrow(expect.objectContaining({ code: 'not-gist-backup' }));
    expect(() => parseBackup('null')).toThrow(expect.objectContaining({ code: 'not-gist-backup' }));
  });
  it('refuses a backup from a newer app', () => {
    const j = JSON.parse(good());
    j.version = BACKUP_VERSION + 1;
    expect(() => parseBackup(JSON.stringify(j))).toThrow(expect.objectContaining({ code: 'too-new' }));
  });
  it('refuses a damaged backup instead of half-reading it', () => {
    const j = JSON.parse(good());
    j.cards[0].word = 42;
    expect(() => parseBackup(JSON.stringify(j))).toThrow(expect.objectContaining({ code: 'damaged' }));
    const k = JSON.parse(good());
    delete k.books;
    expect(() => parseBackup(JSON.stringify(k))).toThrow(expect.objectContaining({ code: 'damaged' }));
    const m = JSON.parse(good());
    m.books[0].progress = 7;
    expect(() => parseBackup(JSON.stringify(m))).toThrow(expect.objectContaining({ code: 'damaged' }));
  });
  it('refuses a huge file without parsing it', () => expect(() => parseBackup('x'.repeat(MAX_BACKUP_CHARS + 1))).toThrow(expect.objectContaining({ code: 'too-big' })));
  it('ignores extra fields', () => {
    const j = JSON.parse(good());
    j.somethingNew = 1;
    j.books[0].extra = true;
    expect(parseBackup(JSON.stringify(j)).books[0]).not.toHaveProperty('extra');
  });
  it('throws BackupError', () => expect(() => parseBackup('x')).toThrow(BackupError));
});

describe('messages', () => {
  it.each(['too-big', 'not-json', 'not-gist-backup', 'too-new', 'damaged', null] as const)('%s has a plain message', (c) => expect(backupErrorMessage(c).length).toBeGreaterThan(10));
  it('describes a backup with counts and the singular', () => {
    expect(describeBackup(buildBackup(full(), { now: NOW }))).toBe('Backup from 2026-12-15: 2 books, 2 words, 1 highlight, 1 bookmark.');
  });
});

describe('sanitizeSettings', () => {
  it('keeps valid values', () => {
    expect(sanitizeSettings({ theme: 'dark', font: 'inter', size: 0.2, align: 'justify', pageTurn: 'scroll', orientation: 'landscape', brightness: 0.5, spacing: 1, margin: 0 })).toEqual({
      theme: 'dark', font: 'inter', size: 0.2, align: 'justify', pageTurn: 'scroll', orientation: 'landscape', brightness: 0.5, spacing: 1, margin: 0,
    });
  });
  it('keeps a valid page animation and drops an unknown one', () => {
    expect(sanitizeSettings({ pageAnimation: 'slide' })).toEqual({ pageAnimation: 'slide' });
    expect(sanitizeSettings({ pageAnimation: 'none' })).toEqual({ pageAnimation: 'none' });
    expect(sanitizeSettings({ pageAnimation: 'spin' })).toEqual({});
  });
  it('keeps a true or false clock-and-battery choice and drops anything else', () => {
    expect(sanitizeSettings({ statusLine: true })).toEqual({ statusLine: true });
    expect(sanitizeSettings({ statusLine: false })).toEqual({ statusLine: false });
    expect(sanitizeSettings({ statusLine: 'yes' })).toEqual({});
    expect(sanitizeSettings({ statusLine: 1 })).toEqual({});
  });
  it('drops anything the reader cannot use and clamps numbers', () => {
    expect(sanitizeSettings({ theme: 'neon', font: 'comic', size: 'big', align: 1, brightness: 9, margin: -3, spacing: NaN, hack: true })).toEqual({ brightness: 1, margin: 0 });
  });
  it('handles nothing', () => {
    expect(sanitizeSettings(undefined)).toEqual({});
    expect(sanitizeSettings({})).toEqual({});
  });
});

describe('mergeBackup', () => {
  const backupOf = (d: AppData) => buildBackup(d, { now: NOW });

  it('restores everything onto an empty phone, with books asking for their file', () => {
    const r = mergeBackup(data(), backupOf(full()));
    expect(r.added).toEqual({ books: 2, cards: 2, highlights: 1, bookmarks: 1 });
    expect(r.needFile).toBe(2);
    expect(r.data.books[0]).toMatchObject({ id: 'b1', fileHash: 'h1', progress: 0.5, lastCfi: 'cfi-1' });
    expect(r.data.books[0].filePath).toBeUndefined();
    expect(r.data.flash.reviewDates).toEqual(['2026-12-01', '2026-12-02']);
    expect(r.data.settings).toMatchObject({ theme: 'sepia', size: 0.7 });
    expect(r.settingsRestored).toBe(true);
  });

  it('changes nothing when the backup is already on the phone', () => {
    const d = full();
    const r = mergeBackup(d, backupOf(d));
    expect(r.added).toEqual({ books: 0, cards: 0, highlights: 0, bookmarks: 0 });
    expect(r.updated).toEqual({ books: 0, cards: 0 });
    expect(r.data.books).toEqual(d.books);
    expect(r.data.flash).toEqual(d.flash);
    expect(r.data.annotations).toEqual(d.annotations);
  });

  it('never deletes what is on the phone', () => {
    const mine = data({ books: [{ id: 'mine', title: 'Mine', author: 'M', progress: 0.1, coverColor: '#0', fileHash: 'hm', filePath: 'f' }], flash: { cards: [card('cm', 'own')], reviewDates: ['2026-12-05'] } });
    const r = mergeBackup(mine, backupOf(full()));
    expect(r.data.books.map((b) => b.id)).toEqual(['mine', 'b1', 'b2']);
    expect(r.data.flash.cards.map((c) => c.word)).toEqual(['own', 'harbour', 'quiet']);
    expect(r.data.flash.reviewDates).toEqual(['2026-12-01', '2026-12-02', '2026-12-05']);
  });

  it('keeps the phone\'s own file and cover, and takes the later reading place', () => {
    const mine = data({ books: [{ id: 'b1', title: 'Tea', author: 'A', progress: 0.2, coverColor: '#000', lastReadAt: '2026-12-01', fileHash: 'h1', filePath: 'file:///mine.epub', coverUri: 'file:///mine.jpg', lastCfi: 'old' }] });
    const r = mergeBackup(mine, backupOf(full()));
    expect(r.data.books[0]).toMatchObject({ filePath: 'file:///mine.epub', coverUri: 'file:///mine.jpg', progress: 0.5, lastReadAt: '2026-12-10', lastCfi: 'cfi-1' });
    expect(r.updated.books).toBe(1);
    expect(r.added.books).toBe(1); // b2
  });

  it('keeps the phone\'s place when it was read more recently', () => {
    const mine = data({ books: [{ id: 'b1', title: 'Tea', author: 'A', progress: 0.9, coverColor: '#000', lastReadAt: '2026-12-14', fileHash: 'h1', filePath: 'f', lastCfi: 'newer' }] });
    const r = mergeBackup(mine, backupOf(full()));
    expect(r.data.books[0]).toMatchObject({ progress: 0.9, lastCfi: 'newer' });
    expect(r.updated.books).toBe(0);
  });

  it('breaks a same-day tie by progress', () => {
    const mine = data({ books: [{ id: 'b1', title: 'Tea', author: 'A', progress: 0.3, coverColor: '#000', lastReadAt: '2026-12-10', fileHash: 'h1', filePath: 'f' }] });
    expect(mergeBackup(mine, backupOf(full())).data.books[0].progress).toBe(0.5);
  });

  it('matches a book by file fingerprint when the ids differ, and moves its notes to this phone\'s id', () => {
    const mine = data({ books: [{ id: 'other-id', title: 'Tea', author: 'A', progress: 0, coverColor: '#000', fileHash: 'h1', filePath: 'f' }] });
    const r = mergeBackup(mine, backupOf(full()));
    expect(r.data.books.map((b) => b.id)).toEqual(['other-id', 'b2']);
    expect(r.data.annotations.highlights[0].bookId).toBe('other-id');
    expect(r.data.annotations.bookmarks[0].bookId).toBe('other-id');
  });

  it('leaves out books with no file fingerprint, and their notes', () => {
    const d = full();
    d.books.push({ id: 'sample', title: 'Demo', author: 'D', progress: 0.3, coverColor: '#0' });
    d.annotations.highlights.push(hl('h9', 'sample', 'loc9'));
    const r = mergeBackup(data(), backupOf(d));
    expect(r.skippedBooks).toBe(1);
    expect(r.data.books.map((b) => b.id)).toEqual(['b1', 'b2']);
    expect(r.added.highlights).toBe(1);
  });

  it('words: matches by English word ignoring case, newer review wins, keeps the phone\'s id', () => {
    const mine = data({ flash: { cards: [card('mine1', 'Harbour', { updatedAt: '2026-12-01', translation: 'old' })], reviewDates: [] } });
    const backup = backupOf(data({ flash: { cards: [card('c1', 'harbour', { updatedAt: '2026-12-09', translation: 'new' })], reviewDates: [] } }));
    const r = mergeBackup(mine, backup);
    expect(r.data.flash.cards).toHaveLength(1);
    expect(r.data.flash.cards[0]).toMatchObject({ id: 'mine1', translation: 'new', updatedAt: '2026-12-09' });
    expect(r.updated.cards).toBe(1);
    // and an older one does not overwrite
    const older = mergeBackup(r.data, backupOf(data({ flash: { cards: [card('c1', 'harbour', { updatedAt: '2026-11-01', translation: 'ancient' })], reviewDates: [] } })));
    expect(older.data.flash.cards[0].translation).toBe('new');
  });

  it('adds only one highlight or bookmark per place', () => {
    const mine = data({ books: [{ id: 'b1', title: 'Tea', author: 'A', progress: 0, coverColor: '#0', fileHash: 'h1', filePath: 'f' }], annotations: { highlights: [hl('local', 'b1', 'loc1')], bookmarks: [bm('localm', 'b1', 'loc2')] } });
    const r = mergeBackup(mine, backupOf(full()));
    expect(r.added.highlights).toBe(0);
    expect(r.added.bookmarks).toBe(0);
    expect(r.data.annotations.highlights.map((h) => h.id)).toEqual(['local']);
  });

  it('does not add the same note twice when restoring twice', () => {
    const once = mergeBackup(data(), backupOf(full()));
    const twice = mergeBackup(once.data, backupOf(full()));
    expect(twice.added).toEqual({ books: 0, cards: 0, highlights: 0, bookmarks: 0 });
    expect(twice.data).toEqual(once.data);
  });

  it('keeps current settings when the backup has none usable', () => {
    const b = backupOf(full());
    b.readerSettings = { theme: 'neon' };
    const mine = data({ settings: { ...defaultSettings, theme: 'dark' } });
    const r = mergeBackup(mine, b);
    expect(r.settingsRestored).toBe(false);
    expect(r.data.settings.theme).toBe('dark');
  });

  it('does not change the data it was given', () => {
    const mine = data({ books: [{ id: 'b1', title: 'Tea', author: 'A', progress: 0, coverColor: '#0', fileHash: 'h1', filePath: 'f' }] });
    const copy = JSON.parse(JSON.stringify(mine));
    mergeBackup(mine, backupOf(full()));
    expect(mine).toEqual(copy);
  });
});

describe('restoreSummary', () => {
  const base = { added: { books: 0, cards: 0, highlights: 0, bookmarks: 0 }, updated: { books: 0, cards: 0 }, skippedBooks: 0, needFile: 0 };
  it('says nothing new when nothing changed', () => expect(restoreSummary(base)).toBe('Everything in that backup was already on this phone.'));
  it('lists what was added and the books that need a file', () => {
    expect(restoreSummary({ ...base, added: { books: 2, cards: 40, highlights: 1, bookmarks: 0 }, needFile: 2 })).toBe(
      'Restored 2 books, 40 words, 1 highlight. 2 books need their files: tap each one in your library and choose the same EPUB.',
    );
    expect(restoreSummary({ ...base, added: { books: 1, cards: 0, highlights: 0, bookmarks: 0 }, needFile: 1 })).toBe('Restored 1 book. 1 book needs its file: tap it in your library and choose the same EPUB.');
  });
  it('mentions updates and skipped books', () => {
    expect(restoreSummary({ ...base, updated: { books: 1, cards: 2 } })).toBe('Your reading places and words are up to date.');
    expect(restoreSummary({ ...base, added: { books: 0, cards: 1, highlights: 0, bookmarks: 0 }, updated: { books: 1, cards: 0 }, skippedBooks: 1 })).toBe('Restored 1 word. 1 older item was brought up to date. 1 book was left out because it cannot be reopened.');
  });
});

describe('export and import flows', () => {
  const fakeDeps = () => {
    const written: Record<string, string> = {};
    return {
      written,
      shared: [] as string[],
      deps: {
        now: () => NOW,
        appVersion: '1.0.0',
        writeTempFile: jest.fn(async (name: string, text: string) => { written[name] = text; return `file:///cache/${name}`; }),
        shareFile: jest.fn(async () => undefined),
        pickTextFile: jest.fn(async () => null as string | null),
      },
    };
  };

  it('writes the file, shares it and reports what is in it', async () => {
    const { deps, written } = fakeDeps();
    const out = await exportBackup(full(), deps);
    expect(out).toEqual({ fileName: 'gist-backup-2026-12-15.json', counts: { books: 2, cards: 2, highlights: 1, bookmarks: 1 } });
    expect(deps.shareFile).toHaveBeenCalledWith('file:///cache/gist-backup-2026-12-15.json', 'gist-backup-2026-12-15.json');
    expect(parseBackup(written['gist-backup-2026-12-15.json']).books).toHaveLength(2);
  });
  it('does not share when writing fails', async () => {
    const { deps } = fakeDeps();
    deps.writeTempFile.mockRejectedValue(new Error('disk full'));
    await expect(exportBackup(full(), deps)).rejects.toThrow('disk full');
    expect(deps.shareFile).not.toHaveBeenCalled();
  });
  it('returns null when the picker is cancelled', async () => {
    const { deps } = fakeDeps();
    expect(await readBackupFile(deps)).toBeNull();
  });
  it('reads a picked file, and throws for a bad one', async () => {
    const { deps } = fakeDeps();
    deps.pickTextFile.mockResolvedValueOnce(serializeBackup(buildBackup(full(), { now: NOW })));
    expect((await readBackupFile(deps))?.books).toHaveLength(2);
    deps.pickTextFile.mockResolvedValueOnce('nope');
    await expect(readBackupFile(deps)).rejects.toMatchObject({ code: 'not-json' });
  });
  it('knows whether there is anything to back up', () => {
    expect(hasAnythingToBackUp(data())).toBe(false);
    expect(hasAnythingToBackUp(full())).toBe(true);
    expect(hasAnythingToBackUp(data({ flash: { cards: [card('c', 'w')], reviewDates: [] } }))).toBe(true);
  });
});

describe('reading days in backups', () => {
  const days = [{ day: '2026-12-14', seconds: 300, pages: 6 }, { day: '2026-12-15', seconds: 900, pages: 14 }];

  it('are written when given, and read back', () => {
    const b = buildBackup(full(), { now: NOW, readingDays: days });
    expect(b.readingDays).toEqual(days);
    expect(parseBackup(serializeBackup(b)).readingDays).toEqual(days);
    expect(describeBackup(b)).toBe('Backup from 2026-12-15: 2 books, 2 words, 1 highlight, 1 bookmark, 2 reading days.');
  });

  it('are left out of the file when none are given, and an older file without them still restores', () => {
    const b = buildBackup(full(), { now: NOW });
    expect(b).not.toHaveProperty('readingDays');
    expect(parseBackup(serializeBackup(b)).readingDays).toBeUndefined();
    const r = mergeBackup(data(), b, [{ day: '2026-12-01', seconds: 60, pages: 1 }]);
    expect(r.readingDays).toEqual([{ day: '2026-12-01', seconds: 60, pages: 1 }]);
    expect(r.readingChanged).toBe(false);
    expect(r.newReadingDays).toBe(0);
  });

  it('refuses a damaged reading log', () => {
    const j = JSON.parse(serializeBackup(buildBackup(full(), { now: NOW, readingDays: days })));
    j.readingDays[0].seconds = -5;
    expect(() => parseBackup(JSON.stringify(j))).toThrow(expect.objectContaining({ code: 'damaged' }));
  });

  it('join the phone\'s log, keeping the larger numbers per day', () => {
    const mine = [{ day: '2026-12-15', seconds: 1200, pages: 10 }, { day: '2026-12-16', seconds: 60, pages: 1 }];
    const r = mergeBackup(data(), buildBackup(full(), { now: NOW, readingDays: days }), mine);
    expect(r.readingDays).toEqual([{ day: '2026-12-14', seconds: 300, pages: 6 }, { day: '2026-12-15', seconds: 1200, pages: 14 }, { day: '2026-12-16', seconds: 60, pages: 1 }]);
    expect(r.newReadingDays).toBe(1);
    expect(r.readingChanged).toBe(true);
  });

  it('never count a day twice when restored again', () => {
    const b = buildBackup(full(), { now: NOW, readingDays: days });
    const once = mergeBackup(data(), b, []);
    const twice = mergeBackup(data(), b, once.readingDays);
    expect(twice.readingDays).toEqual(once.readingDays);
    expect(twice.readingChanged).toBe(false);
    expect(twice.newReadingDays).toBe(0);
  });

  it('are mentioned in the summary', () => {
    const base = { added: { books: 0, cards: 0, highlights: 0, bookmarks: 0 }, updated: { books: 0, cards: 0 }, skippedBooks: 0, needFile: 0 };
    expect(restoreSummary({ ...base, newReadingDays: 12 })).toBe('Restored 12 reading days.');
    expect(restoreSummary({ ...base, newReadingDays: 1 })).toBe('Restored 1 reading day.');
  });

  it('are shared through the export flow', async () => {
    const written: Record<string, string> = {};
    const deps = { now: () => NOW, writeTempFile: jest.fn(async (n: string, t: string) => { written[n] = t; return `file:///${n}`; }), shareFile: jest.fn(async () => undefined), pickTextFile: jest.fn(async () => null) };
    await exportBackup(full(), deps, days);
    expect(parseBackup(written['gist-backup-2026-12-15.json']).readingDays).toEqual(days);
  });
});

describe('shelves in backups', () => {
  const backupShelves = [{ id: 's1', name: 'Tamil', bookIds: ['b1', 'b2'] }, { id: 's2', name: 'To read', bookIds: ['b2'] }];
  const withShelves = () => buildBackup(full(), { now: NOW, shelves: backupShelves });

  it('are written and read back, and mentioned when describing the backup', () => {
    const b = withShelves();
    expect(parseBackup(serializeBackup(b)).shelves).toEqual(backupShelves);
    expect(describeBackup(b)).toBe('Backup from 2026-12-15: 2 books, 2 words, 1 highlight, 1 bookmark, 2 shelves.');
  });

  it('are left out of the file when none are given, and an older file still restores', () => {
    const b = buildBackup(full(), { now: NOW });
    expect(b).not.toHaveProperty('shelves');
    const r = mergeBackup(data(), b, [], [{ id: 'x', name: 'Mine', bookIds: [] }]);
    expect(r.shelves).toEqual([{ id: 'x', name: 'Mine', bookIds: [] }]);
    expect(r.shelvesChanged).toBe(false);
  });

  it('refuses a damaged shelf', () => {
    const j = JSON.parse(serializeBackup(withShelves()));
    j.shelves[0].name = '';
    expect(() => parseBackup(JSON.stringify(j))).toThrow(expect.objectContaining({ code: 'damaged' }));
  });

  it('come back on an empty phone with their books', () => {
    const r = mergeBackup(data(), withShelves());
    expect(r.shelves).toEqual(backupShelves);
    expect(r.newShelves).toBe(2);
    expect(r.shelvesChanged).toBe(true);
  });

  it('match a shelf by name ignoring case, adding books without removing any', () => {
    const mine = [{ id: 'mine', name: 'TAMIL', bookIds: ['b1', 'other'] }];
    const phone = data({ books: [{ id: 'b1', title: 'Tea', author: 'A', progress: 0, coverColor: '#0', fileHash: 'h1', filePath: 'f' }, { id: 'other', title: 'O', author: 'A', progress: 0, coverColor: '#0', fileHash: 'ho', filePath: 'f' }] });
    const r = mergeBackup(phone, withShelves(), [], mine);
    expect(r.shelves[0]).toEqual({ id: 'mine', name: 'TAMIL', bookIds: ['b1', 'other', 'b2'] });
    expect(r.shelves[1]).toMatchObject({ id: 's2', name: 'To read', bookIds: ['b2'] });
    expect(r.newShelves).toBe(1);
  });

  it('follow a book that matched by file fingerprint to this phone\'s id', () => {
    const phone = data({ books: [{ id: 'local-id', title: 'Tea', author: 'A', progress: 0, coverColor: '#0', fileHash: 'h1', filePath: 'f' }] });
    const r = mergeBackup(phone, withShelves());
    expect(r.shelves[0].bookIds).toEqual(['local-id', 'b2']);
  });

  it('leave out books that could not be restored', () => {
    const d = full();
    d.books.push({ id: 'sample', title: 'Demo', author: 'D', progress: 0, coverColor: '#0' });
    const r = mergeBackup(data(), buildBackup(d, { now: NOW, shelves: [{ id: 's1', name: 'Mixed', bookIds: ['b1', 'sample', 'missing-entirely'] }] }));
    expect(r.shelves[0].bookIds).toEqual(['b1']);
  });

  it('give a restored shelf a fresh id when its id is already used by another shelf', () => {
    const r = mergeBackup(data(), withShelves(), [], [{ id: 's1', name: 'Something else', bookIds: [] }]);
    expect(r.shelves.map((x) => x.id)).toEqual(['s1', 's1-restored', 's2']);
  });

  it('never repeat a book or a shelf when restored twice', () => {
    const once = mergeBackup(data(), withShelves());
    const twice = mergeBackup(data({ books: once.data.books }), withShelves(), [], once.shelves);
    expect(twice.shelves).toEqual(once.shelves);
    expect(twice.shelvesChanged).toBe(false);
    expect(twice.newShelves).toBe(0);
  });

  it('are mentioned in the restore summary', () => {
    const base = { added: { books: 0, cards: 0, highlights: 0, bookmarks: 0 }, updated: { books: 0, cards: 0 }, skippedBooks: 0, needFile: 0 };
    expect(restoreSummary({ ...base, newShelves: 2 })).toBe('Restored 2 shelves.');
    expect(restoreSummary({ ...base, newShelves: 1 })).toBe('Restored 1 shelf.');
  });
});
