// Turns the app's data into sync records and back. Pure functions, so they are easy to test.
import { SyncRecord } from '../api/client';
import { AnnotationState, Bookmark, Highlight } from '../annotations/reducer';
import { Book } from '../data/sampleBooks';
import { Card } from '../flashcards/scheduler';
import { FlashState } from '../flashcards/reducer';
import { defaultSettings, ReaderSettings } from '../reader/readerSettings';
import { localChange, SyncState } from './engine';

export type AppData = { books: Book[]; flash: FlashState; annotations: AnnotationState; settings: ReaderSettings };

const FIRST_SYNC = '1970-01-02T00:00:00.000Z';

/** Same text for the same content, whatever order the keys come back in. */
const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));

// The server accepts only these characters, up to 100. EPUB locations don't fit, so they are hashed.
const fnv = (s: string, seed: number) => {
  let h = seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
};
export function recordId(kind: string, key: string): string {
  const id = `${kind}:${key}`;
  return id.length <= 100 && /^[A-Za-z0-9_.:|-]+$/.test(id) ? id : `${kind}:h.${fnv(key, 2166136261)}${fnv(key, 84696351)}`;
}

function items(d: AppData, known: SyncState['records']) {
  const out = new Map<string, Pick<SyncRecord, 'kind' | 'data'>>();
  const add = (kind: SyncRecord['kind'], key: string, data: object) => out.set(recordId(kind, key), { kind, data: data as Record<string, unknown> });
  d.flash.cards.forEach((c) => add('flashcard', c.id, c));
  d.annotations.bookmarks.forEach((b) => add('bookmark', b.id, b));
  d.annotations.highlights.forEach((h) => add('highlight', h.id, h));
  // One record per book: its details and reading place. Book ids come from the file's hash, so they match on every phone.
  // (Book files themselves are not synced; another phone shows the book and asks for the file.)
  d.books.filter((b) => b.fileHash || b.progress > 0 || b.lastCfi).forEach((b) =>
    add('progress', b.id, {
      bookId: b.id, title: b.title, author: b.author, coverColor: b.coverColor, fileHash: b.fileHash ?? null,
      progress: b.progress, lastCfi: b.lastCfi ?? null, lastReadAt: b.lastReadAt ?? null,
    }));
  if (d.flash.reviewDates.length || known['settings:streak']) add('settings', 'streak', { reviewDates: [...d.flash.reviewDates].sort() });
  if (known['settings:reader'] || stable(d.settings) !== stable(defaultSettings)) add('settings', 'reader', d.settings);
  return out;
}

/** Queues everything that differs from what sync last saw. */
export function capture(state: SyncState, d: AppData, now: string): SyncState {
  // Before the first sync, use a very old time so the account's copy wins any clash.
  const at = state.cursor === 0 ? FIRST_SYNC : now;
  const current = items(d, state.records);
  let next = state;
  current.forEach((item, id) => {
    const old = state.records[id];
    // A removed book stays removed until something about it changes (a phone that still has the file stays quiet).
    if (old && (!old.deletedAt || item.kind === 'progress') && stable(old.data) === stable(item.data)) return;
    next = localChange(next, { id, ...item, updatedAt: old?.deletedAt ? now : at, deletedAt: null }); // bringing a removed book back is a new action
  });
  Object.values(state.records).forEach((r) => {
    // Progress is kept when a book is removed from this phone.
    if (r.deletedAt || current.has(r.id) || r.kind === 'progress' || r.kind === 'settings') return;
    next = localChange(next, { ...r, updatedAt: now, deletedAt: now });
  });
  return next;
}

function merge<T extends { id: string }>(list: T[], records: SyncRecord[]): T[] {
  const map = new Map(list.map((x) => [x.id, x]));
  records.forEach((r) => {
    const id = r.data.id as string;
    if (r.deletedAt) map.delete(id);
    else map.set(id, r.data as unknown as T);
  });
  const out = [...map.values()];
  return stable(out) === stable(list) ? list : out; // unchanged lists keep their identity
}

/** The app's data with the synced records laid on top. */
export function applyRecords(state: SyncState, d: AppData): AppData {
  const of = (kind: SyncRecord['kind']) => Object.values(state.records).filter((r) => r.kind === kind);
  const liveProgress = of('progress').filter((r) => !r.deletedAt);
  const progress = new Map(liveProgress.map((r) => [r.data.bookId as string, r.data]));
  const removed = new Set(of('progress').filter((r) => r.deletedAt).map((r) => r.data.bookId as string));
  let booksChanged = false;
  // A placeholder (no file here) disappears when the book was removed from the account.
  const kept = d.books.filter((b) => {
    const gone = !b.filePath && removed.has(b.id) && !progress.has(b.id);
    if (gone) booksChanged = true;
    return !gone;
  });
  const books = kept.map((b) => {
    const p = progress.get(b.id) as { progress: number; lastCfi: string | null; lastReadAt: string | null } | undefined;
    if (!p || (p.progress === b.progress && p.lastCfi === (b.lastCfi ?? null) && p.lastReadAt === (b.lastReadAt ?? null))) return b;
    booksChanged = true;
    return { ...b, progress: p.progress, lastCfi: p.lastCfi ?? undefined, lastReadAt: p.lastReadAt ?? undefined };
  });
  // Books from another phone appear without a file.
  const have = new Set(books.map((b) => b.id));
  liveProgress.forEach((r) => {
    const p = r.data as { bookId?: unknown; title?: unknown; author?: unknown; coverColor?: unknown; fileHash?: unknown; progress?: unknown; lastCfi?: unknown; lastReadAt?: unknown };
    if (typeof p.bookId !== 'string' || have.has(p.bookId) || typeof p.title !== 'string' || typeof p.fileHash !== 'string') return; // older records have no details
    have.add(p.bookId);
    booksChanged = true;
    books.push({
      id: p.bookId, title: p.title, author: typeof p.author === 'string' ? p.author : 'Unknown author',
      coverColor: typeof p.coverColor === 'string' ? p.coverColor : '#7A2E8E', fileHash: p.fileHash,
      progress: typeof p.progress === 'number' ? p.progress : 0,
      ...(typeof p.lastCfi === 'string' ? { lastCfi: p.lastCfi } : {}),
      ...(typeof p.lastReadAt === 'string' ? { lastReadAt: p.lastReadAt } : {}),
    });
  });
  const cards = merge<Card>(d.flash.cards, of('flashcard'));
  const bookmarks = merge<Bookmark>(d.annotations.bookmarks, of('bookmark'));
  const highlights = merge<Highlight>(d.annotations.highlights, of('highlight'));
  const remote = of('settings').find((r) => r.id === 'settings:reader');
  const days = of('settings').find((r) => r.id === 'settings:streak')?.data.reviewDates as string[] | undefined;
  const reviewDates = days ? [...new Set([...d.flash.reviewDates, ...days])].sort() : d.flash.reviewDates; // days only ever get added
  const settings = remote && stable(remote.data) !== stable(d.settings) ? { ...d.settings, ...(remote.data as Partial<ReaderSettings>) } : d.settings;
  return {
    books: booksChanged ? books : d.books,
    flash: cards === d.flash.cards && reviewDates.length === d.flash.reviewDates.length ? d.flash : { ...d.flash, cards, reviewDates },
    annotations: bookmarks === d.annotations.bookmarks && highlights === d.annotations.highlights ? d.annotations : { bookmarks, highlights },
    settings,
  };
}

/** Re-queues edits made while a sync was running. */
export function replayEdits(before: SyncState, during: SyncState, after: SyncState): SyncState {
  return during.dirty.reduce((s, id) => (during.records[id] === before.records[id] ? s : localChange(s, during.records[id])), after);
}

/** Removes a book from the account's list (its record is marked deleted so other phones drop their placeholder). */
export function forgetBook(state: SyncState, bookId: string, now: string): SyncState {
  const r = state.records[recordId('progress', bookId)];
  return r && !r.deletedAt ? localChange(state, { ...r, updatedAt: now, deletedAt: now }) : state;
}
