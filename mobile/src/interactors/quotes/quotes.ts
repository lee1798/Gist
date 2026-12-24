import type { Highlight } from '../../annotations/reducer';
import type { Book } from '../../data/sampleBooks';
import { isMissingFile } from '../../library/missingFile';

export type QuoteItem = {
  id: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  text: string;
  note?: string;
  color: string;
  createdAt: string;
  locationKey: string;
  /** False when the book's file is not on this phone, so the reader cannot open it at this place. */
  canOpen: boolean;
};

export const UNKNOWN_BOOK = 'Unknown book';

/** Every highlight with its book, newest first. A highlight whose book was removed is kept, under "Unknown book". */
export function buildQuotes(highlights: Highlight[], books: Book[]): QuoteItem[] {
  const byId = new Map(books.map((b) => [b.id, b]));
  return highlights
    .map<QuoteItem>((h) => {
      const book = byId.get(h.bookId);
      return {
        id: h.id, bookId: h.bookId, bookTitle: book?.title ?? UNKNOWN_BOOK, bookAuthor: book?.author ?? '', text: h.text, note: h.note,
        color: h.color, createdAt: h.createdAt, locationKey: h.locationKey, canOpen: !!book && !isMissingFile(book),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}

/** Quotes that contain the words typed (in the text, the note, or the book's title or author), optionally for one book. */
export function filterQuotes(items: QuoteItem[], query: string, bookId: string | null): QuoteItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((i) => {
    if (bookId && i.bookId !== bookId) return false;
    if (!q) return true;
    return [i.text, i.note ?? '', i.bookTitle, i.bookAuthor].some((s) => s.toLowerCase().includes(q));
  });
}

/** The books that have quotes, for the filter chips, most quotes first. */
export function quoteBooks(items: QuoteItem[]): { bookId: string; title: string; count: number }[] {
  const map = new Map<string, { bookId: string; title: string; count: number }>();
  for (const i of items) {
    const e = map.get(i.bookId) ?? { bookId: i.bookId, title: i.bookTitle, count: 0 };
    e.count++;
    map.set(i.bookId, e);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

export function quotesCountLabel(shown: number, total: number): string {
  const q = (n: number) => `${n} ${n === 1 ? 'quote' : 'quotes'}`;
  return shown === total ? q(total) : `${shown} of ${q(total)}`;
}

/** One quote ready to send to a friend. The private note is not included. */
export function quoteShareText(i: Pick<QuoteItem, 'text' | 'bookTitle' | 'bookAuthor'>): string {
  const source = i.bookTitle === UNKNOWN_BOOK ? '' : `\n— ${i.bookAuthor ? `${i.bookTitle}, ${i.bookAuthor}` : i.bookTitle}`;
  return `“${i.text}”${source}`;
}

/**
 * All the quotes as plain text, grouped by book (A to Z), each book's quotes in the order they were made.
 * Notes are included, since this is the reader's own copy.
 */
export function quotesToText(items: QuoteItem[], today: string): string {
  const groups = new Map<string, QuoteItem[]>();
  for (const i of items) groups.set(i.bookId, [...(groups.get(i.bookId) ?? []), i]);
  const blocks = [...groups.values()]
    .sort((a, b) => a[0].bookTitle.localeCompare(b[0].bookTitle, undefined, { sensitivity: 'base' }))
    .map((quotes) => {
      const first = quotes[0];
      const head = first.bookAuthor ? `${first.bookTitle} — ${first.bookAuthor}` : first.bookTitle;
      const entries = [...quotes]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
        .map((q) => [`“${q.text}”`, ...(q.note ? [`Note: ${q.note}`] : []), `(${q.createdAt})`].join('\n'));
      return [head, '='.repeat(Math.min(head.length, 40)), entries.join('\n\n')].join('\n');
    });
  const header = `Quotes from Gist\nExported ${today}`;
  return blocks.length ? `${header}\n\n${blocks.join('\n\n')}\n` : `${header}\n`;
}

/** Where the reader should jump to for a saved place. Old highlights saved a paragraph number instead of an EPUB location. */
export function jumpParams(locationKey: string): { jumpToCfi: string } | { jumpToParagraph: number } {
  return locationKey.startsWith('epubcfi') ? { jumpToCfi: locationKey } : { jumpToParagraph: parseInt(locationKey.split('-')[0], 10) || 0 };
}

/** What to say when a quote cannot be opened in the reader. */
export function cannotOpenMessage(item: Pick<QuoteItem, 'bookTitle'>): string {
  return item.bookTitle === UNKNOWN_BOOK ? 'That book is no longer in your library.' : 'This book’s file is not on this phone. Tap the book in your library to choose it.';
}
