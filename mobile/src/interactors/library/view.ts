import type { Book } from '../../data/sampleBooks';
import type { Shelf } from '../../shelves/reducer';

export type SortKey = 'recent' | 'title' | 'author' | 'progress';
export type StatusFilter = 'all' | 'reading' | 'unread' | 'finished';
export type BookStatus = 'unread' | 'reading' | 'finished';

/** `shelf` is a shelf id, or null for the whole library. */
export type LibraryView = { sort: SortKey; filter: StatusFilter; shelf: string | null };

export const defaultView: LibraryView = { sort: 'recent', filter: 'all', shelf: null };

export const sortOptions: { key: SortKey; label: string }[] = [
  { key: 'recent', label: 'Last read' },
  { key: 'title', label: 'Title' },
  { key: 'author', label: 'Author' },
  { key: 'progress', label: 'Progress' },
];

export const filterOptions: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'reading', label: 'Reading' },
  { key: 'unread', label: 'Not started' },
  { key: 'finished', label: 'Finished' },
];

/** Shown as 100% on the book row from 99.5% up, so that is where "Finished" starts. */
const FINISHED_AT = 0.995;

export function bookStatus(b: Pick<Book, 'progress'>): BookStatus {
  if (b.progress >= FINISHED_AT) return 'finished';
  return b.progress > 0 ? 'reading' : 'unread';
}

const byText = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });

/** Books matching the filter, in the chosen order. Does not change the list it is given. */
export function applyView(books: Book[], view: LibraryView, shelves: Shelf[] = []): Book[] {
  const shelf = view.shelf === null ? undefined : shelves.find((s) => s.id === view.shelf);
  const onShelf = shelf ? new Set(shelf.bookIds) : null;
  const inShelf = onShelf ? books.filter((b) => onShelf.has(b.id)) : books;
  const shown = view.filter === 'all' ? [...inShelf] : inShelf.filter((b) => bookStatus(b) === view.filter);
  const byTitle = (a: Book, b: Book) => byText(a.title, b.title);
  switch (view.sort) {
    case 'title':
      return shown.sort(byTitle);
    case 'author':
      return shown.sort((a, b) => byText(a.author, b.author) || byTitle(a, b));
    case 'progress':
      return shown.sort((a, b) => b.progress - a.progress || byTitle(a, b));
    default: // recent: newest first, books never read last
      return shown.sort((a, b) => (b.lastReadAt ?? '').localeCompare(a.lastReadAt ?? '') || byTitle(a, b));
  }
}

export const isDefaultView = (v: LibraryView): boolean => v.sort === defaultView.sort && v.filter === defaultView.filter && v.shelf === defaultView.shelf;

/** A saved view can name a shelf that was deleted since. That counts as the whole library. */
export const normalizeView = (v: LibraryView, shelves: Shelf[]): LibraryView => (v.shelf !== null && !shelves.some((s) => s.id === v.shelf) ? { ...v, shelf: null } : v);

/** How many books each filter would show, for the chips. */
export function filterCounts(books: Book[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = { all: books.length, reading: 0, unread: 0, finished: 0 };
  for (const b of books) counts[bookStatus(b)]++;
  return counts;
}

/** Reads a saved view. Anything unknown falls back to the default for that part, so an old or damaged value never breaks the library. */
export function parseView(raw: unknown): LibraryView {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    sort: sortOptions.some((o) => o.key === r.sort) ? (r.sort as SortKey) : defaultView.sort,
    filter: filterOptions.some((o) => o.key === r.filter) ? (r.filter as StatusFilter) : defaultView.filter,
    shelf: typeof r.shelf === 'string' && r.shelf ? r.shelf : null,
  };
}

export const sortLabel = (k: SortKey): string => sortOptions.find((o) => o.key === k)?.label ?? '';

/** What to show when the filter hides every book. */
export function emptyFilterMessage(filter: StatusFilter): string {
  switch (filter) {
    case 'reading':
      return 'No books in progress. Open a book to start reading.';
    case 'unread':
      return 'Every book has been started.';
    case 'finished':
      return 'No finished books yet.';
    default:
      return 'No books to show.';
  }
}

/** The heading above the list. The plain list says "All books"; a changed view says what it is showing. */
export function listHeading(view: LibraryView, count: number, shelfName?: string): string {
  if (isDefaultView(view)) return 'All books';
  const filter = filterOptions.find((o) => o.key === view.filter)?.label ?? 'All';
  const scope = shelfName ? (view.filter === 'all' ? shelfName : `${shelfName} · ${filter}`) : filter;
  const base = `${scope} · ${count} ${count === 1 ? 'book' : 'books'}`;
  return view.sort === defaultView.sort ? base : `${base} · by ${sortLabel(view.sort).toLowerCase()}`;
}
