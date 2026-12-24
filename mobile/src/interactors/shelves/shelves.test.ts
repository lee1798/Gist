import type { Book } from '../../data/sampleBooks';
import type { Shelf } from '../../shelves/reducer';
import { booksOnShelf, checkShelfName, emptyShelfMessage, MAX_SHELF_NAME, MAX_SHELVES, newShelfId, shelfCountLabel, shelfCounts, shelvesOfBook } from './shelves';

const book = (id: string): Book => ({ id, title: `T${id}`, author: 'A', progress: 0, coverColor: '#000' });
const shelf = (id: string, name: string, bookIds: string[] = []): Shelf => ({ id, name, bookIds });

describe('checkShelfName', () => {
  const shelves = [shelf('1', 'Tamil'), shelf('2', 'To read')];
  it('accepts a good name, tidying spaces', () => expect(checkShelfName('  Poetry   books ', shelves)).toEqual({ ok: true, name: 'Poetry books' }));
  it('refuses an empty name', () => {
    expect(checkShelfName('', shelves)).toEqual({ ok: false, message: 'Give the shelf a name.' });
    expect(checkShelfName('   ', shelves).ok).toBe(false);
  });
  it('refuses a name that is too long', () => {
    expect(checkShelfName('x'.repeat(MAX_SHELF_NAME), shelves).ok).toBe(true);
    expect(checkShelfName('x'.repeat(MAX_SHELF_NAME + 1), shelves)).toEqual({ ok: false, message: `Shelf names can be up to ${MAX_SHELF_NAME} characters.` });
  });
  it('refuses a name already used, ignoring case and spacing', () => {
    expect(checkShelfName('tamil', shelves)).toEqual({ ok: false, message: 'You already have a shelf with that name.' });
    expect(checkShelfName(' TO   READ ', shelves).ok).toBe(false);
  });
  it('lets a shelf keep its own name when renaming, but not take another\'s', () => {
    expect(checkShelfName('Tamil', shelves, '1')).toEqual({ ok: true, name: 'Tamil' });
    expect(checkShelfName('Tamil', shelves, '2').ok).toBe(false);
  });
  it('stops at the maximum number of shelves, but still allows renaming', () => {
    const many = Array.from({ length: MAX_SHELVES }, (_, i) => shelf(`s${i}`, `Shelf ${i}`));
    expect(checkShelfName('One more', many)).toEqual({ ok: false, message: `You can have up to ${MAX_SHELVES} shelves.` });
    expect(checkShelfName('Renamed', many, 's3').ok).toBe(true);
  });
});

describe('newShelfId', () => {
  it('makes an id that is not taken', () => {
    const taken = [shelf(newShelfId([], () => 0.5), 'A')];
    const id = newShelfId(taken, () => 0.5);
    expect(id).toMatch(/^shelf-/);
    expect(taken.some((s) => s.id === id)).toBe(false);
  });
  it('gives different ids on separate calls', () => expect(newShelfId([])).not.toBe(newShelfId([])));
});

describe('membership', () => {
  const books = [book('a'), book('b'), book('c')];
  const shelves = [shelf('1', 'Tamil', ['a', 'b', 'gone']), shelf('2', 'Empty'), shelf('3', 'Both', ['b'])];
  it('counts only books that are still in the library', () => expect(shelfCounts(shelves, books)).toEqual({ '1': 2, '2': 0, '3': 1 }));
  it('lists the shelves a book is on', () => {
    expect(shelvesOfBook(shelves, 'b')).toEqual(['1', '3']);
    expect(shelvesOfBook(shelves, 'c')).toEqual([]);
  });
  it('gives the books on a shelf, or all books with no shelf', () => {
    expect(booksOnShelf(books, shelves[0]).map((b) => b.id)).toEqual(['a', 'b']);
    expect(booksOnShelf(books, undefined)).toBe(books);
  });
  it('words counts and the empty-shelf hint', () => {
    expect(shelfCountLabel(1)).toBe('1 book');
    expect(shelfCountLabel(0)).toBe('0 books');
    expect(emptyShelfMessage('Tamil')).toMatch(/“Tamil” has no books yet/);
  });
});
