import type { Book } from '../../data/sampleBooks';
import type { Shelf } from '../../shelves/reducer';

export const MAX_SHELF_NAME = 40;
export const MAX_SHELVES = 50;

export type NameCheck = { ok: true; name: string } | { ok: false; message: string };

/** Checks a shelf name typed by the reader. `exceptId` is the shelf being renamed, so keeping its own name is allowed. */
export function checkShelfName(raw: string, shelves: Shelf[], exceptId?: string): NameCheck {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name) return { ok: false, message: 'Give the shelf a name.' };
  if (name.length > MAX_SHELF_NAME) return { ok: false, message: `Shelf names can be up to ${MAX_SHELF_NAME} characters.` };
  if (shelves.some((s) => s.id !== exceptId && s.name.toLowerCase() === name.toLowerCase())) return { ok: false, message: 'You already have a shelf with that name.' };
  if (exceptId === undefined && shelves.length >= MAX_SHELVES) return { ok: false, message: `You can have up to ${MAX_SHELVES} shelves.` };
  return { ok: true, name };
}

/** A new id that is not used yet. `random` is only there so tests can pass a fixed value. */
export function newShelfId(shelves: Shelf[], random: () => number = Math.random): string {
  let id: string;
  do id = `shelf-${Date.now().toString(36)}-${Math.floor(random() * 1e6).toString(36)}`;
  while (shelves.some((s) => s.id === id));
  return id;
}

/** How many books each shelf holds. Books that were removed from the library do not count. */
export function shelfCounts(shelves: Shelf[], books: Book[]): Record<string, number> {
  const ids = new Set(books.map((b) => b.id));
  return Object.fromEntries(shelves.map((s) => [s.id, s.bookIds.filter((id) => ids.has(id)).length]));
}

export const shelvesOfBook = (shelves: Shelf[], bookId: string): string[] => shelves.filter((s) => s.bookIds.includes(bookId)).map((s) => s.id);

export function booksOnShelf(books: Book[], shelf: Shelf | undefined): Book[] {
  if (!shelf) return books;
  const on = new Set(shelf.bookIds);
  return books.filter((b) => on.has(b.id));
}

export const shelfCountLabel = (n: number): string => `${n} ${n === 1 ? 'book' : 'books'}`;

/** What to say when a shelf is empty. */
export const emptyShelfMessage = (name: string): string => `“${name}” has no books yet. Press and hold a book in your library and choose Shelves.`;
