import { emptyAnnotations } from '../annotations/reducer';
import { defaultSettings } from '../reader/readerSettings';
import { emptySyncState } from './engine';
import { AppData, applyRecords, capture, forgetBook, replayEdits } from './records';

const T = '2026-12-08T10:00:00.000Z';
const card = { id: 'c1', word: 'gist', translation: 't', meaning: 'm', easeFactor: 2.5, intervalDays: 0, repetitions: 0, dueDate: '2026-12-08', createdAt: '2026-12-08', updatedAt: '2026-12-08' };
const book = { id: 'bk-1', title: 'B', author: 'A', progress: 0, coverColor: '#000' };
const empty: AppData = { books: [book], flash: { cards: [], reviewDates: [] }, annotations: emptyAnnotations, settings: defaultSettings };
const one: AppData = { ...empty, flash: { cards: [card], reviewDates: [] } };
const synced = { ...capture(emptySyncState, one, T), dirty: [], cursor: 5 };

it('queues nothing for a fresh install', () => expect(capture(emptySyncState, empty, T)).toBe(emptySyncState));
it('gives the first sync an old time so the account wins', () => expect(capture(emptySyncState, one, T).records['flashcard:c1'].updatedAt.startsWith('1970')).toBe(true));
it('does not queue unchanged data', () => expect(capture(synced, one, T)).toBe(synced));
it('marks a removed card as deleted', () => expect(capture(synced, empty, T).records['flashcard:c1'].deletedAt).toBe(T));
it('adds and removes cards from synced records', () => {
  expect(applyRecords(synced, empty).flash.cards).toEqual([card]);
  expect(applyRecords(capture(synced, empty, T), one).flash.cards).toEqual([]);
});
it('keeps identity when nothing differs', () => expect(applyRecords(synced, one).flash).toBe(one.flash));
it('applies progress to a book imported later', () => {
  const s = capture(synced, { ...one, books: [{ ...book, progress: 0.5 }] }, T);
  expect(capture(s, one, T).records['progress:bk-1'].deletedAt).toBeNull();
  expect(applyRecords(s, one).books[0].progress).toBe(0.5);
});
it('keeps an edit made while syncing', () => {
  const during = capture(synced, empty, T);
  expect(replayEdits(synced, during, synced).dirty).toEqual(['flashcard:c1']);
});

it('merges review days from two phones', () => {
  const a = { ...empty, flash: { cards: [], reviewDates: ['2026-12-01', '2026-12-03'] } };
  const s = capture(synced, a, T);
  const b = { ...empty, flash: { cards: [], reviewDates: ['2026-12-02'] } };
  expect(applyRecords(s, b).flash.reviewDates).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
});

const HASH = 'a'.repeat(64);
const real = { ...book, id: 'bk-abc', title: 'Tea', author: 'N', fileHash: HASH, filePath: 'file:///x.epub', progress: 0.3, lastCfi: 'epubcfi(/6/2)', lastReadAt: '2026-12-01' };
const withBooks = (books: AppData['books']): AppData => ({ ...empty, books });

it('syncs the book list: details and reading place', () => {
  const s = capture(emptySyncState, withBooks([real]), T);
  expect(s.records['progress:bk-abc'].data).toMatchObject({ bookId: 'bk-abc', title: 'Tea', author: 'N', fileHash: HASH, progress: 0.3, lastCfi: 'epubcfi(/6/2)' });
});
it('shows a book from another phone as a placeholder without a file', () => {
  const s = capture(emptySyncState, withBooks([real]), T);
  const out = applyRecords(s, withBooks([]));
  expect(out.books).toHaveLength(1);
  expect(out.books[0]).toMatchObject({ id: 'bk-abc', title: 'Tea', author: 'N', fileHash: HASH, progress: 0.3, lastCfi: 'epubcfi(/6/2)' });
  expect(out.books[0].filePath).toBeUndefined();
});
it('adds no placeholder for a book that is already here', () => {
  const s = capture(emptySyncState, withBooks([real]), T);
  const here = withBooks([real]);
  expect(applyRecords(s, here).books).toBe(here.books);
});
it('older records without a title or file hash make no placeholder', () => {
  const s = capture(emptySyncState, withBooks([{ ...book, id: 'bk-old', progress: 0.4 }]), T);
  expect(applyRecords(s, withBooks([])).books).toEqual([]);
});
it('removing a book drops its placeholders, and a phone that has the file stays quiet', () => {
  const s = capture(emptySyncState, withBooks([real]), T);
  const gone = forgetBook(s, 'bk-abc', T);
  expect(gone.records['progress:bk-abc'].deletedAt).toBe(T);
  const placeholder = { id: 'bk-abc', title: 'Tea', author: 'N', coverColor: '#000', fileHash: HASH, progress: 0.3 };
  expect(applyRecords(gone, withBooks([placeholder])).books).toEqual([]);
  expect(capture(gone, withBooks([real]), T)).toBe(gone);
});
it('reading further after a removal brings the book back', () => {
  const gone = forgetBook(capture(emptySyncState, withBooks([real]), T), 'bk-abc', T);
  const next = capture(gone, withBooks([{ ...real, progress: 0.6 }]), T);
  expect(next.records['progress:bk-abc'].deletedAt).toBeNull();
});
