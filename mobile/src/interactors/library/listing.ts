import type { Book } from '../../data/sampleBooks';
import { isMissingFile } from '../../library/missingFile';

/**
 * Splits the library into the "Continue reading" book and the rest.
 * The most recently read book that has been started and whose file is on this phone is the current one.
 * Everything is ordered most recently read first; books never read go last.
 */
export function splitLibrary(books: Book[]): { current: Book | null; others: Book[] } {
  const sorted = [...books].sort((a, b) => (b.lastReadAt ?? '').localeCompare(a.lastReadAt ?? ''));
  const current = sorted.find((b) => b.progress > 0 && !isMissingFile(b)) ?? null;
  return { current, others: sorted.filter((b) => b.id !== current?.id) };
}
