import type { Book } from '../../data/sampleBooks';
import { defaultSettings, ReaderSettings } from '../../reader/readerSettings';
import { fontOptions } from '../../reader/fonts';
import type { AppData } from '../../sync/records';
import type { Shelf } from '../../shelves/reducer';
import { mergeReadingDays, ReadingDay } from '../stats/summary';
import { Backup, backupSchema, BACKUP_KIND, BACKUP_VERSION } from './schema';
export type { Backup } from './schema';

/** Backups bigger than this are refused before they are even parsed. A real one is a few hundred KB. */
export const MAX_BACKUP_CHARS = 25_000_000;

export type BackupErrorCode = 'too-big' | 'not-json' | 'not-gist-backup' | 'too-new' | 'damaged';

export class BackupError extends Error {
  constructor(public code: BackupErrorCode) {
    super(code);
    this.name = 'BackupError';
  }
}

export const backupErrorMessage = (code: BackupErrorCode | null): string => {
  switch (code) {
    case 'too-big':
      return 'That file is too big to be a Gist backup.';
    case 'not-json':
    case 'not-gist-backup':
      return 'That is not a Gist backup file.';
    case 'too-new':
      return 'This backup was made by a newer version of Gist. Update the app and try again.';
    case 'damaged':
      return 'That backup file is damaged, so nothing was changed.';
    default:
      return 'Couldn’t read that file. Nothing was changed.';
  }
};

export const backupFileName = (now: Date): string => `gist-backup-${now.toISOString().slice(0, 10)}.json`;

/**
 * Everything that is the reader's own work. The EPUB files and covers stay out: they are big, and they
 * are the reader's own copies. A restored book comes back asking for its file, the same as a book synced from another phone.
 */
export function buildBackup(data: AppData, meta: { now: Date; appVersion?: string; readingDays?: ReadingDay[]; shelves?: Shelf[] }): Backup {
  return {
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    createdAt: meta.now.toISOString(),
    ...(meta.appVersion ? { appVersion: meta.appVersion } : {}),
    books: data.books.map((b) => ({
      id: b.id, title: b.title, author: b.author, progress: b.progress, coverColor: b.coverColor,
      ...(b.lastReadAt ? { lastReadAt: b.lastReadAt } : {}),
      ...(b.fileHash ? { fileHash: b.fileHash } : {}),
      ...(b.lastCfi ? { lastCfi: b.lastCfi } : {}),
    })),
    cards: data.flash.cards.map((c) => ({ ...c })),
    reviewDates: [...data.flash.reviewDates].sort(),
    highlights: data.annotations.highlights.map((h) => ({ ...h })),
    bookmarks: data.annotations.bookmarks.map((b) => ({ ...b })),
    ...(meta.readingDays ? { readingDays: meta.readingDays.map((d) => ({ ...d })) } : {}),
    ...(meta.shelves ? { shelves: meta.shelves.map((s) => ({ ...s, bookIds: [...s.bookIds] })) } : {}),
    readerSettings: { ...data.settings },
  };
}

export const serializeBackup = (b: Backup): string => JSON.stringify(b, null, 1);

/** Reads and checks a backup file. Throws BackupError and never returns half-valid data. */
export function parseBackup(text: string): Backup {
  if (text.length > MAX_BACKUP_CHARS) throw new BackupError('too-big');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('not-json');
  }
  if (!raw || typeof raw !== 'object' || (raw as { kind?: unknown }).kind !== BACKUP_KIND) throw new BackupError('not-gist-backup');
  const version = (raw as { version?: unknown }).version;
  if (typeof version === 'number' && version > BACKUP_VERSION) throw new BackupError('too-new');
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) throw new BackupError('damaged');
  return parsed.data;
}

export type Counts = { books: number; cards: number; highlights: number; bookmarks: number };

export const countsOf = (b: Pick<Backup, 'books' | 'cards' | 'highlights' | 'bookmarks'>): Counts => ({
  books: b.books.length, cards: b.cards.length, highlights: b.highlights.length, bookmarks: b.bookmarks.length,
});

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The line shown before restoring, so the person knows what they picked. */
export function describeBackup(b: Backup): string {
  const c = countsOf(b);
  const days = b.readingDays?.length ? `, ${plural(b.readingDays.length, 'reading day', 'reading days')}` : '';
  const shelves = b.shelves?.length ? `, ${plural(b.shelves.length, 'shelf', 'shelves')}` : '';
  return `Backup from ${b.createdAt.slice(0, 10)}: ${plural(c.books, 'book', 'books')}, ${plural(c.cards, 'word', 'words')}, ${plural(c.highlights, 'highlight', 'highlights')}, ${plural(c.bookmarks, 'bookmark', 'bookmarks')}${days}${shelves}.`;
}

/** Keeps only values the reader can really use. Anything else is ignored and the current value stays. */
export function sanitizeSettings(raw: Record<string, unknown> | undefined): Partial<ReaderSettings> {
  if (!raw) return {};
  const out: Partial<ReaderSettings> = {};
  const oneOf = <T extends string>(v: unknown, options: readonly T[]): T | undefined => (options.includes(v as T) ? (v as T) : undefined);
  const unit = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : undefined);
  const set = <K extends keyof ReaderSettings>(k: K, v: ReaderSettings[K] | undefined) => {
    if (v !== undefined) out[k] = v;
  };
  set('theme', oneOf(raw.theme, ['auto', 'white', 'paper', 'sepia', 'dark', 'black'] as const));
  set('font', oneOf(raw.font, fontOptions.map((f) => f.id)));
  set('size', unit(raw.size));
  set('spacing', unit(raw.spacing));
  set('margin', unit(raw.margin));
  set('brightness', unit(raw.brightness));
  set('align', oneOf(raw.align, ['left', 'justify'] as const));
  set('pageTurn', oneOf(raw.pageTurn, ['pages', 'scroll'] as const));
  set('pageAnimation', oneOf(raw.pageAnimation, ['slide', 'reveal', 'fade', 'none'] as const));
  set('statusLine', typeof raw.statusLine === 'boolean' ? raw.statusLine : undefined);
  set('orientation', oneOf(raw.orientation, ['auto', 'portrait', 'landscape'] as const));
  return out;
}

export type RestoreResult = {
  data: AppData;
  added: Counts;
  updated: { books: number; cards: number };
  /** Books in the backup that cannot be reopened (no file fingerprint), left out with their notes. */
  skippedBooks: number;
  /** Books that were restored without their file and need it chosen once. */
  needFile: number;
  settingsRestored: boolean;
  /** The reading log after joining. Per day the larger numbers win, so restoring twice never counts a day twice. */
  readingDays: ReadingDay[];
  /** Days in the backup that this phone had no reading for. */
  newReadingDays: number;
  /** True when joining changed the reading log at all. */
  readingChanged: boolean;
  /** The shelves after joining. A shelf matches by name, ignoring case; its books are added, never removed. */
  shelves: Shelf[];
  newShelves: number;
  shelvesChanged: boolean;
};

const newerBook = (incoming: Backup['books'][number], mine: Book): boolean => {
  const a = incoming.lastReadAt ?? '';
  const b = mine.lastReadAt ?? '';
  return a !== b ? a > b : incoming.progress > mine.progress;
};

/**
 * Adds what is in the backup to what is on the phone. Nothing on the phone is deleted.
 * - Books match by id, then by file fingerprint. The one read more recently decides the place; the phone keeps its own file and cover.
 * - Words match by the English word (the same rule as saving a word twice). The one reviewed more recently wins.
 * - Highlights and bookmarks are added unless the phone already has one at that place in that book.
 * - Review days are joined. Reader settings from the backup replace the current ones.
 */
export function mergeBackup(current: AppData, backup: Backup, currentReadingDays: ReadingDay[] = [], currentShelves: Shelf[] = []): RestoreResult {
  const added: Counts = { books: 0, cards: 0, highlights: 0, bookmarks: 0 };
  const updated = { books: 0, cards: 0 };
  let skippedBooks = 0;
  let needFile = 0;

  // --- books
  const books = [...current.books];
  const idMap = new Map<string, string>(); // backup id -> id on this phone
  for (const inc of backup.books) {
    const i = books.findIndex((b) => b.id === inc.id || (!!inc.fileHash && b.fileHash === inc.fileHash));
    if (i >= 0) {
      idMap.set(inc.id, books[i].id);
      if (newerBook(inc, books[i])) {
        books[i] = { ...books[i], progress: inc.progress, ...(inc.lastReadAt ? { lastReadAt: inc.lastReadAt } : {}), ...(inc.lastCfi ? { lastCfi: inc.lastCfi } : {}) };
        updated.books++;
      }
    } else if (inc.fileHash) {
      idMap.set(inc.id, inc.id);
      books.push({ id: inc.id, title: inc.title, author: inc.author, progress: inc.progress, coverColor: inc.coverColor, fileHash: inc.fileHash, ...(inc.lastReadAt ? { lastReadAt: inc.lastReadAt } : {}), ...(inc.lastCfi ? { lastCfi: inc.lastCfi } : {}) });
      added.books++;
      needFile++;
    } else {
      skippedBooks++;
    }
  }
  const bookIds = new Set(books.map((b) => b.id));

  // --- words
  const cards = [...current.flash.cards];
  for (const inc of backup.cards) {
    const i = cards.findIndex((c) => c.word.toLowerCase() === inc.word.toLowerCase());
    if (i >= 0) {
      if (inc.updatedAt > cards[i].updatedAt) {
        cards[i] = { ...inc, id: cards[i].id };
        updated.cards++;
      }
    } else if (!cards.some((c) => c.id === inc.id)) {
      cards.push({ ...inc });
      added.cards++;
    }
  }
  const reviewDates = [...new Set([...current.flash.reviewDates, ...backup.reviewDates])].sort();

  // --- notes
  const highlights = [...current.annotations.highlights];
  for (const inc of backup.highlights) {
    const bookId = idMap.get(inc.bookId) ?? inc.bookId;
    if (!bookIds.has(bookId)) continue;
    if (highlights.some((h) => h.id === inc.id || (h.bookId === bookId && h.locationKey === inc.locationKey))) continue;
    highlights.push({ ...inc, bookId });
    added.highlights++;
  }
  const bookmarks = [...current.annotations.bookmarks];
  for (const inc of backup.bookmarks) {
    const bookId = idMap.get(inc.bookId) ?? inc.bookId;
    if (!bookIds.has(bookId)) continue;
    if (bookmarks.some((b) => b.id === inc.id || (b.bookId === bookId && b.locationKey === inc.locationKey))) continue;
    bookmarks.push({ ...inc, bookId });
    added.bookmarks++;
  }

  // --- settings
  const fromBackup = sanitizeSettings(backup.readerSettings);
  const settingsRestored = Object.keys(fromBackup).length > 0;
  const settings: ReaderSettings = settingsRestored ? { ...defaultSettings, ...fromBackup } : current.settings;

  // --- reading log
  const readingDays = backup.readingDays?.length ? mergeReadingDays(currentReadingDays, backup.readingDays) : currentReadingDays;
  const have = new Set(currentReadingDays.map((d) => d.day));
  const newReadingDays = (backup.readingDays ?? []).filter((d) => !have.has(d.day)).length;
  const readingChanged = JSON.stringify(readingDays) !== JSON.stringify(currentReadingDays);

  // --- shelves
  const shelves = currentShelves.map((sh) => ({ ...sh, bookIds: [...sh.bookIds] }));
  let newShelves = 0;
  for (const inc of backup.shelves ?? []) {
    const onPhone = [...new Set(inc.bookIds.map((id) => idMap.get(id) ?? id).filter((id) => bookIds.has(id)))];
    const i = shelves.findIndex((sh) => sh.name.toLowerCase() === inc.name.toLowerCase());
    if (i >= 0) {
      for (const id of onPhone) if (!shelves[i].bookIds.includes(id)) shelves[i].bookIds.push(id);
    } else {
      const id = shelves.some((sh) => sh.id === inc.id) ? `${inc.id}-restored` : inc.id;
      shelves.push({ id, name: inc.name, bookIds: onPhone });
      newShelves++;
    }
  }
  const shelvesChanged = JSON.stringify(shelves) !== JSON.stringify(currentShelves);

  return {
    data: { books, flash: { cards, reviewDates }, annotations: { highlights, bookmarks }, settings },
    added, updated, skippedBooks, needFile, settingsRestored, readingDays, newReadingDays, readingChanged, shelves, newShelves, shelvesChanged,
  };
}

/** What to tell the person once the restore is done. */
export function restoreSummary(r: Pick<RestoreResult, 'added' | 'updated' | 'skippedBooks' | 'needFile'> & { newReadingDays?: number; newShelves?: number }): string {
  const parts: string[] = [];
  const add = (n: number, one: string, many: string) => n > 0 && parts.push(plural(n, one, many));
  add(r.added.books, 'book', 'books');
  add(r.added.cards, 'word', 'words');
  add(r.added.highlights, 'highlight', 'highlights');
  add(r.added.bookmarks, 'bookmark', 'bookmarks');
  add(r.newReadingDays ?? 0, 'reading day', 'reading days');
  add(r.newShelves ?? 0, 'shelf', 'shelves');
  const changed = r.updated.books + r.updated.cards;
  let text = parts.length ? `Restored ${parts.join(', ')}.` : changed > 0 ? 'Your reading places and words are up to date.' : 'Everything in that backup was already on this phone.';
  if (parts.length && changed > 0) text += ` ${plural(changed, 'older item was', 'older items were')} brought up to date.`;
  if (r.needFile === 1) text += ' 1 book needs its file: tap it in your library and choose the same EPUB.';
  else if (r.needFile > 1) text += ` ${r.needFile} books need their files: tap each one in your library and choose the same EPUB.`;
  if (r.skippedBooks > 0) text += ` ${plural(r.skippedBooks, 'book was', 'books were')} left out because it cannot be reopened.`;
  return text;
}
