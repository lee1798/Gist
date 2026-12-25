import { strFromU8, unzipSync } from 'fflate';

export type Book = {
  file: string; title: string; sourceName: string; size: number;
  author?: string; cover?: string; coverChecked?: boolean; addedAt?: number; openedAt?: number;
  progress?: number; finishedAt?: string; folderShelf?: string; cloudCopy?: boolean;
};
export type Shelf = { id: string; name: string; bookIds: string[]; changedAt: number; folderUri?: string };

export const SORTS = ['date ↓', 'date ↑', 'title ↓', 'title ↑', 'author ↓', 'author ↑', 'last read'] as const;
export type Sort = (typeof SORTS)[number];

const text = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });

export function sortBooks(books: Book[], sort: Sort): Book[] {
  const used = (b: Book) => b.openedAt ?? b.addedAt ?? 0;
  const first = (b: Book) => b.author?.split(',')[0].trim() ?? '';
  // No author sorts last when ascending.
  const author = (a: Book, b: Book) => (first(a) && first(b) ? text(first(a), first(b)) : first(a) ? -1 : first(b) ? 1 : 0);
  const by: Record<Sort, (a: Book, b: Book) => number> = {
    'date ↓': (a, b) => used(b) - used(a),
    'date ↑': (a, b) => used(a) - used(b),
    'title ↑': (a, b) => text(a.title, b.title),
    'title ↓': (a, b) => text(b.title, a.title),
    'author ↑': author,
    'author ↓': (a, b) => author(b, a),
    'last read': (a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0),
  };
  return [...books].sort(by[sort]);
}

export const searchBooks = (books: Book[], q: string) =>
  books.filter((b) => `${b.title} ${b.author ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));

export const recentBook = (books: Book[]) => sortBooks(books.filter((b) => b.openedAt && !b.finishedAt), 'last read')[0];

export const splitAuthors = (s: string) => s.split(',').map((a) => a.trim()).filter(Boolean).join(', ');

/** Adds or removes books on one shelf. */
export const editShelf = (shelves: Shelf[], id: string, bookIds: string[], add: boolean): Shelf[] =>
  shelves.map((s) =>
    s.id !== id ? s : { ...s, changedAt: Date.now(), bookIds: add ? [...new Set([...s.bookIds, ...bookIds])] : s.bookIds.filter((b) => !bookIds.includes(b)) },
  );

/** Author and cover image from inside an EPUB. */
export function epubInfo(bytes: Uint8Array): { author?: string; cover?: { ext: string; data: Uint8Array } } {
  const meta = unzipSync(bytes, { filter: (f) => f.name.endsWith('.opf') && f.originalSize < 5_000_000 });
  const [path, raw] = Object.entries(meta)[0] ?? [];
  if (!raw) return {};
  const opf = strFromU8(raw);
  const author = [...opf.matchAll(/<dc:creator[^>]*>([^<]+)</g)].map((m) => m[1].trim()).join(', ') || undefined;
  const items = [...opf.matchAll(/<item\b[^>]*>/g)].map((m) => m[0]);
  const coverId = opf.match(/<meta[^>]*name="cover"[^>]*content="([^"]+)"/)?.[1];
  const item = items.find((i) => i.includes('cover-image')) ?? items.find((i) => coverId && i.includes(`id="${coverId}"`));
  const href = item?.match(/href="([^"]+)"/)?.[1];
  if (!href) return { author };
  const name = path.slice(0, path.lastIndexOf('/') + 1) + decodeURIComponent(href);
  const data = unzipSync(bytes, { filter: (f) => f.name === name && f.originalSize < 10_000_000 })[name];
  return { author, cover: data && { ext: name.slice(name.lastIndexOf('.') + 1), data } };
}
