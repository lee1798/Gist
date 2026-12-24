import type { Book } from '../../data/sampleBooks';
import { openBookAction, OFFLINE_BANNER, showSyncFailure, syncBanner } from './actions';
import { importCandidates, importErrorCode, importErrorNotice, importResultNotice, shouldReportImportError } from './importing';
import { splitLibrary } from './listing';
import { ImportError } from '../../library/importBook';

const book = (id: string, o: Partial<Book> = {}): Book => ({ id, title: `Book ${id}`, author: 'A', progress: 0.3, coverColor: '#000', filePath: `file:///${id}.epub`, ...o });

describe('splitLibrary', () => {
  it('makes the most recently read started book the current one', () => {
    const { current, others } = splitLibrary([book('a', { lastReadAt: '2026-12-01' }), book('b', { lastReadAt: '2026-12-10' }), book('c', { lastReadAt: '2026-12-05' })]);
    expect(current?.id).toBe('b');
    expect(others.map((b) => b.id)).toEqual(['c', 'a']);
  });
  it('skips books that were never started', () => {
    const { current, others } = splitLibrary([book('a', { progress: 0, lastReadAt: '2026-12-10' }), book('b', { lastReadAt: '2026-12-01' })]);
    expect(current?.id).toBe('b');
    expect(others.map((b) => b.id)).toEqual(['a']);
  });
  it('skips a book whose file is on another phone', () => {
    const missing = book('a', { filePath: undefined, fileHash: 'h', lastReadAt: '2026-12-10' });
    const { current, others } = splitLibrary([missing, book('b', { lastReadAt: '2026-12-01' })]);
    expect(current?.id).toBe('b');
    expect(others.map((b) => b.id)).toEqual(['a']);
  });
  it('has no current book when nothing has been started', () => {
    const { current, others } = splitLibrary([book('a', { progress: 0 }), book('b', { progress: 0 })]);
    expect(current).toBeNull();
    expect(others).toHaveLength(2);
  });
  it('puts books that were never read last', () => {
    const { others } = splitLibrary([book('a', { progress: 0 }), book('b', { lastReadAt: '2026-12-01' }), book('c', { progress: 0, lastReadAt: '2026-11-01' })]);
    expect(others.map((b) => b.id)).toEqual(['c', 'a']);
  });
  it('handles an empty library and does not change the list it was given', () => {
    expect(splitLibrary([])).toEqual({ current: null, others: [] });
    const input = [book('a', { lastReadAt: '1' }), book('b', { lastReadAt: '2' })];
    splitLibrary(input);
    expect(input.map((b) => b.id)).toEqual(['a', 'b']);
  });
});

describe('import notices', () => {
  it.each([
    ['cancelled', 'Cancelled. Nothing was added.'],
    ['not-epub', 'Please choose an EPUB file.'],
    ['wrong-file', 'That is not the same file. Choose the same EPUB you imported on your other phone.'],
    ['unreadable', 'Couldn’t open that file.'],
    [null, 'Couldn’t open that file.'],
  ] as const)('%s', (code, text) => expect(importErrorNotice(code)).toBe(text));

  it('only unexpected errors are reported', () => {
    expect(shouldReportImportError(null)).toBe(true);
    for (const c of ['cancelled', 'not-epub', 'wrong-file', 'unreadable'] as const) expect(shouldReportImportError(c)).toBe(false);
  });

  it('reads the code of an ImportError and nothing else', () => {
    expect(importErrorCode(new ImportError('not-epub'))).toBe('not-epub');
    expect(importErrorCode(new Error('boom'))).toBeNull();
    expect(importErrorCode('boom')).toBeNull();
  });

  it('says a book was added, with its title', () => {
    expect(importResultNotice({ status: 'added', book: book('n', { title: 'Tea' }) }, [])).toBe('Added “Tea”');
  });
  it('says "Ready to read" when a book from another phone just got its file', () => {
    const placeholder = book('n', { filePath: undefined, fileHash: 'h' });
    expect(importResultNotice({ status: 'added', book: book('n', { title: 'Tea' }) }, [placeholder])).toBe('Ready to read “Tea”');
  });
  it('says a duplicate is already there', () => {
    expect(importResultNotice({ status: 'duplicate', book: book('n') }, [book('n')])).toBe('That book is already in your library.');
  });
  it('keeps only books with a file as import candidates', () => {
    expect(importCandidates([book('a'), book('b', { filePath: undefined, fileHash: 'h' })]).map((b) => b.id)).toEqual(['a']);
  });
});

describe('library actions', () => {
  it('asks for the file when it is missing, otherwise opens the reader', () => {
    expect(openBookAction(book('a'))).toBe('open-reader');
    expect(openBookAction(book('a', { filePath: undefined, fileHash: 'h' }))).toBe('choose-file');
    expect(openBookAction(book('a', { filePath: undefined }))).toBe('open-reader'); // a sample book: no file, no fingerprint
  });
  it('shows the offline banner only when offline', () => {
    expect(syncBanner('offline')).toBe(OFFLINE_BANNER);
    for (const s of ['idle', 'syncing', 'failed'] as const) expect(syncBanner(s)).toBeNull();
  });
  it('shows the sync failure bar only when failed and no other message is up', () => {
    expect(showSyncFailure('failed', false)).toBe(true);
    expect(showSyncFailure('failed', true)).toBe(false);
    expect(showSyncFailure('idle', false)).toBe(false);
  });
});
