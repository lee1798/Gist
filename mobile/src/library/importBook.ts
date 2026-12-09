import { Book } from '../data/sampleBooks';
import { NotAnEpubError, readEpubMetaFromBase64 } from './epubMeta';

/** The phone-specific parts, passed in so the import steps can be tested without a phone. */
export type ImportDeps = {
  readBase64(uri: string): Promise<string>;
  sha256(text: string): Promise<string>;
  copyBook(fromUri: string, id: string): Promise<string>; // returns where the copy now lives
  saveCover(id: string, ext: string, base64: string): Promise<string>; // returns the cover's uri
};

export type ImportResult = { status: 'added'; book: Book } | { status: 'duplicate'; book: Book };

export class ImportError extends Error {
  constructor(public code: 'not-epub' | 'unreadable' | 'wrong-file') {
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
export async function importEpub(file: { uri: string; name: string }, existing: Book[], deps: ImportDeps, opts: { expectId?: string } = {}): Promise<ImportResult> {
  if (!/\.epub$/i.test(file.name)) throw new ImportError('not-epub');

  let base64: string;
  try {
    base64 = await deps.readBase64(file.uri);
  } catch {
    throw new ImportError('unreadable');
  }

  const hash = await deps.sha256(base64);
  const id = `bk-${hash.slice(0, 16)}`;
  if (opts.expectId && opts.expectId !== id) throw new ImportError('wrong-file');
  const dup = existing.find((b) => b.id === id);
  if (dup) return { status: 'duplicate', book: dup };

  let meta;
  try {
    meta = await readEpubMetaFromBase64(base64, titleFromFileName(file.name));
  } catch (e) {
    throw new ImportError(e instanceof NotAnEpubError ? 'not-epub' : 'unreadable');
  }

  let filePath: string;
  try {
    filePath = await deps.copyBook(file.uri, id);
  } catch {
    throw new ImportError('unreadable');
  }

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
