import type { Book } from '../../data/sampleBooks';
import { ImportError } from '../../library/importBook';
import { isMissingFile } from '../../library/missingFile';

export type ImportErrorCode = ImportError['code'];

/** The code of an import error the app knows about, or null for anything unexpected. */
export function importErrorCode(e: unknown): ImportErrorCode | null {
  return e instanceof ImportError ? e.code : null;
}

/** Only unexpected failures are worth a crash report. A wrong file or a cancel is the person's own doing. */
export const shouldReportImportError = (code: ImportErrorCode | null): boolean => code === null;

/** What to tell the person when an import fails. */
export function importErrorNotice(code: ImportErrorCode | null): string {
  switch (code) {
    case 'cancelled':
      return 'Cancelled. Nothing was added.';
    case 'not-epub':
      return 'Please choose an EPUB file.';
    case 'wrong-file':
      return 'That is not the same file. Choose the same EPUB you imported on your other phone.';
    default:
      return 'Couldn’t open that file.';
  }
}

/** What to tell the person when an import finishes. A book that came from another phone and just got its file says "Ready to read". */
export function importResultNotice(result: { status: 'added' | 'duplicate'; book: Book }, libraryBefore: Book[]): string {
  if (result.status !== 'added') return 'That book is already in your library.';
  const reconnected = libraryBefore.some((b) => b.id === result.book.id && isMissingFile(b));
  return reconnected ? `Ready to read “${result.book.title}”` : `Added “${result.book.title}”`;
}

/** Books without a file on this phone (they came from another phone) do not count as already imported. */
export const importCandidates = (books: Book[]): Book[] => books.filter((b) => b.filePath);
