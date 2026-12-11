import { bytesToBase64 } from './base64';
import { Book } from '../data/sampleBooks';
import { NotAnEpubError, readEpubMetaFromBase64, readEpubMetaFromLazyZip } from './epubMeta';
import { BadZipError, openLazyZip } from './lazyZip';

/** The phone-specific parts, passed in so the import steps can be tested without a phone. */
export type ImportDeps = {
  readBase64(uri: string): Promise<string>;
  sha256(text: string): Promise<string>;
  copyBook(fromUri: string, id: string): Promise<string>; // returns where the copy now lives
  saveCover(id: string, ext: string, base64: string): Promise<string>; // returns the cover's uri
  /** Big books are never loaded whole. These two read the file's size and a piece of it. */
  fileSize?(uri: string): Promise<number>;
  readRange?(uri: string, offset: number, length: number): Promise<Uint8Array>;
};

/** From this size on, a book is read in pieces (it would not fit in memory as one text). */
export const BIG_BOOK_BYTES = 16 * 1024 * 1024;
const SAMPLE = 1024 * 1024;

export class BigBookError extends Error {}

export type ImportResult = { status: 'added'; book: Book } | { status: 'duplicate'; book: Book };

export class ImportError extends Error {
  constructor(public code: 'not-epub' | 'unreadable' | 'wrong-file' | 'cancelled') {
    super(code);
    this.name = 'ImportError';
  }
}

const coverColors = ['#7A2E8E', '#E8588A', '#A05AB5', '#5E2A6E'];

export const titleFromFileName = (name: string) => name.replace(/\.epub$/i, '').replace(/[_-]+/g, ' ').trim() || 'Untitled';

/**
 * `expectId`: when the person is supplying the file for a book that came from another phone, the file
 * must be that very book. Anything else is refused before it is copied.
 */
export async function importEpub(file: { uri: string; name: string }, existing: Book[], deps: ImportDeps, opts: { expectId?: string; onStep?: (step: 1 | 2 | 3 | 4) => void; isCancelled?: () => boolean } = {}): Promise<ImportResult> {
  const step = (n: 1 | 2 | 3 | 4) => {
    if (opts.isCancelled?.()) throw new ImportError('cancelled');
    opts.onStep?.(n);
  };
  step(1); // reading the file
  if (!/\.epub$/i.test(file.name)) throw new ImportError('not-epub');

  let size = 0;
  try {
    size = (await deps.fileSize?.(file.uri)) ?? 0;
  } catch {
    size = 0;
  }
  const big = size >= BIG_BOOK_BYTES && !!deps.readRange;

  let base64 = '';
  let hash: string;
  try {
    if (big) {
      // Fingerprint a big book from its size plus three 1 MB pieces (start, middle, end). Small books keep the old fingerprint.
      const read = deps.readRange!;
      const pieces = await Promise.all([0, Math.floor(size / 2) - SAMPLE / 2, size - SAMPLE].map((o) => read(file.uri, o, SAMPLE)));
      const text = pieces.map((p) => bytesToBase64(p)).join('|');
      hash = await deps.sha256(`big:${size}:${text}`);
    } else {
      base64 = await deps.readBase64(file.uri);
      hash = await deps.sha256(base64);
    }
  } catch {
    throw new ImportError('unreadable');
  }
  const id = `bk-${hash.slice(0, 16)}`;
  if (opts.expectId && opts.expectId !== id) throw new ImportError('wrong-file');
  const dup = existing.find((b) => b.id === id);
  if (dup) return { status: 'duplicate', book: dup };

  step(2); // checking that it is an EPUB
  let meta;
  try {
    if (big) {
      const lazy = await openLazyZip({ size, read: (o, l) => deps.readRange!(file.uri, o, l) });
      meta = await readEpubMetaFromLazyZip(lazy, titleFromFileName(file.name));
    } else {
      meta = await readEpubMetaFromBase64(base64, titleFromFileName(file.name));
    }
  } catch (e) {
    throw new ImportError(e instanceof NotAnEpubError || e instanceof BadZipError ? 'not-epub' : 'unreadable');
  }

  step(3); // saving the book on this phone
  let filePath: string;
  try {
    filePath = await deps.copyBook(file.uri, id);
  } catch {
    throw new ImportError('unreadable');
  }

  step(4); // the cover
  let coverUri: string | undefined;
  if (meta.cover) {
    try {
      coverUri = await deps.saveCover(id, meta.cover.ext, meta.cover.base64);
    } catch {
      coverUri = undefined; // a missing cover is fine, the book still imports
    }
  }

  const color = coverColors[parseInt(hash.slice(0, 2), 16) % coverColors.length];
  return {
    status: 'added',
    book: { id, title: meta.title, author: meta.author, progress: 0, coverColor: color, filePath, fileHash: hash, ...(coverUri ? { coverUri } : {}) },
  };
}
