import type { Book } from '../../data/sampleBooks';
import type { Shelf } from '../../shelves/reducer';
import { applyView, normalizeView, bookStatus, defaultView, emptyFilterMessage, filterCounts, isDefaultView, listHeading, parseView, sortLabel } from './view';

const book = (id: string, o: Partial<Book> = {}): Book => ({ id, title: `Title ${id}`, author: `Author ${id}`, progress: 0.3, coverColor: '#000', ...o });
const ids = (bs: Book[]) => bs.map((b) => b.id);

describe('bookStatus', () => {
  it.each([
    [0, 'unread'],
    [0.01, 'reading'],
    [0.5, 'reading'],
    [0.994, 'reading'],
    [0.995, 'finished'],
    [1, 'finished'],
  ] as const)('%s -> %s', (progress, status) => expect(bookStatus({ progress })).toBe(status));
});

describe('applyView: filter', () => {
  const books = [book('a', { progress: 0 }), book('b', { progress: 0.4 }), book('c', { progress: 1 }), book('d', { progress: 0.9 })];
  it('shows everything for All', () => expect(applyView(books, { sort: 'title', filter: 'all', shelf: null })).toHaveLength(4));
  it('shows only started books for Reading', () => expect(ids(applyView(books, { sort: 'title', filter: 'reading', shelf: null }))).toEqual(['b', 'd']));
  it('shows only books not started', () => expect(ids(applyView(books, { sort: 'title', filter: 'unread', shelf: null }))).toEqual(['a']));
  it('shows only finished books', () => expect(ids(applyView(books, { sort: 'title', filter: 'finished', shelf: null }))).toEqual(['c']));
});

describe('applyView: sort', () => {
  it('last read: newest first, never-read last, ties by title', () => {
    const books = [book('a', { lastReadAt: '2026-12-01' }), book('b'), book('c', { lastReadAt: '2026-12-10' }), book('d', { lastReadAt: '2026-12-01', title: 'Aardvark' })];
    expect(ids(applyView(books, { sort: 'recent', filter: 'all', shelf: null }))).toEqual(['c', 'd', 'a', 'b']);
  });
  it('title: A to Z ignoring case, with numbers in order', () => {
    const books = [book('1', { title: 'banana' }), book('2', { title: 'Apple 10' }), book('3', { title: 'apple 2' }), book('4', { title: 'Cherry' })];
    expect(ids(applyView(books, { sort: 'title', filter: 'all', shelf: null }))).toEqual(['3', '2', '1', '4']);
  });
  it('author: A to Z, then title', () => {
    const books = [book('1', { author: 'Silva', title: 'B' }), book('2', { author: 'Fernando', title: 'Z' }), book('3', { author: 'Silva', title: 'A' })];
    expect(ids(applyView(books, { sort: 'author', filter: 'all', shelf: null }))).toEqual(['2', '3', '1']);
  });
  it('progress: furthest first, then title', () => {
    const books = [book('1', { progress: 0.2, title: 'B' }), book('2', { progress: 0.9 }), book('3', { progress: 0.2, title: 'A' })];
    expect(ids(applyView(books, { sort: 'progress', filter: 'all', shelf: null }))).toEqual(['2', '3', '1']);
  });
  it('filters and sorts together, and leaves the original list alone', () => {
    const books = [book('1', { progress: 0.8 }), book('2', { progress: 0.2 }), book('3', { progress: 0 })];
    const before = ids(books);
    expect(ids(applyView(books, { sort: 'progress', filter: 'reading', shelf: null }))).toEqual(['1', '2']);
    expect(ids(books)).toEqual(before);
  });
  it('handles an empty library', () => expect(applyView([], defaultView)).toEqual([]));
});

describe('view helpers', () => {
  it('knows the default view', () => {
    expect(isDefaultView(defaultView)).toBe(true);
    expect(isDefaultView({ sort: 'title', filter: 'all', shelf: null })).toBe(false);
    expect(isDefaultView({ sort: 'recent', filter: 'finished', shelf: null })).toBe(false);
  });
  it('counts books for each filter', () => {
    expect(filterCounts([book('a', { progress: 0 }), book('b'), book('c', { progress: 1 }), book('d', { progress: 0.5 })])).toEqual({ all: 4, reading: 2, unread: 1, finished: 1 });
    expect(filterCounts([])).toEqual({ all: 0, reading: 0, unread: 0, finished: 0 });
  });
  it('labels the sorts and the empty filters', () => {
    expect(sortLabel('recent')).toBe('Last read');
    expect(sortLabel('progress')).toBe('Progress');
    expect(emptyFilterMessage('finished')).toBe('No finished books yet.');
    expect(emptyFilterMessage('reading')).toMatch(/in progress/);
    expect(emptyFilterMessage('unread')).toMatch(/started/);
    expect(emptyFilterMessage('all')).toBe('No books to show.');
  });
});

describe('parseView', () => {
  it('reads a good value', () => expect(parseView({ sort: 'author', filter: 'finished', shelf: null })).toEqual({ sort: 'author', filter: 'finished', shelf: null }));
  it('falls back per part for anything unknown', () => {
    expect(parseView({ sort: 'banana', filter: 'reading', shelf: null })).toEqual({ sort: 'recent', filter: 'reading', shelf: null });
    expect(parseView({ sort: 'title', filter: 7 })).toEqual({ sort: 'title', filter: 'all', shelf: null });
  });
  it.each([null, undefined, 'x', 5, []])('uses the default for %p', (v) => expect(parseView(v)).toEqual(defaultView));
});

describe('listHeading', () => {
  it('says "All books" for the plain list', () => expect(listHeading(defaultView, 12)).toBe('All books'));
  it('names the filter and the count, with the singular', () => {
    expect(listHeading({ sort: 'recent', filter: 'reading', shelf: null }, 3)).toBe('Reading · 3 books');
    expect(listHeading({ sort: 'recent', filter: 'finished', shelf: null }, 1)).toBe('Finished · 1 book');
    expect(listHeading({ sort: 'recent', filter: 'unread', shelf: null }, 0)).toBe('Not started · 0 books');
  });
  it('adds the sort when it is not the default', () => {
    expect(listHeading({ sort: 'title', filter: 'all', shelf: null }, 5)).toBe('All · 5 books · by title');
    expect(listHeading({ sort: 'progress', filter: 'reading', shelf: null }, 2)).toBe('Reading · 2 books · by progress');
    expect(listHeading({ sort: 'recent', filter: 'all', shelf: null }, 5)).toBe('All books');
  });
});

describe('shelves in the view', () => {
  const books = [book('a', { progress: 0 }), book('b', { progress: 0.5 }), book('c', { progress: 1 })];
  const shelves: Shelf[] = [{ id: 's1', name: 'Tamil', bookIds: ['a', 'b', 'gone'] }, { id: 's2', name: 'Empty', bookIds: [] }];

  it('shows only the books on the chosen shelf', () => {
    expect(ids(applyView(books, { sort: 'title', filter: 'all', shelf: 's1' }, shelves))).toEqual(['a', 'b']);
    expect(applyView(books, { sort: 'title', filter: 'all', shelf: 's2' }, shelves)).toEqual([]);
  });
  it('combines the shelf with the status filter', () => {
    expect(ids(applyView(books, { sort: 'title', filter: 'reading', shelf: 's1' }, shelves))).toEqual(['b']);
  });
  it('shows everything for no shelf, and for a shelf that no longer exists', () => {
    expect(applyView(books, { sort: 'title', filter: 'all', shelf: null }, shelves)).toHaveLength(3);
    expect(applyView(books, { sort: 'title', filter: 'all', shelf: 'deleted' }, shelves)).toHaveLength(3);
    expect(applyView(books, { sort: 'title', filter: 'all', shelf: 's1' })).toHaveLength(3); // shelves not given
  });
  it('a chosen shelf is not the default view', () => {
    expect(isDefaultView({ sort: 'recent', filter: 'all', shelf: 's1' })).toBe(false);
  });
  it('normalizeView drops a deleted shelf and keeps a real one', () => {
    expect(normalizeView({ sort: 'title', filter: 'all', shelf: 'deleted' }, shelves)).toEqual({ sort: 'title', filter: 'all', shelf: null });
    const v = { sort: 'title', filter: 'all', shelf: 's1' } as const;
    expect(normalizeView(v, shelves)).toBe(v);
    expect(normalizeView(defaultView, shelves)).toBe(defaultView);
  });
  it('names the shelf in the heading', () => {
    expect(listHeading({ sort: 'recent', filter: 'all', shelf: 's1' }, 2, 'Tamil')).toBe('Tamil · 2 books');
    expect(listHeading({ sort: 'recent', filter: 'reading', shelf: 's1' }, 1, 'Tamil')).toBe('Tamil · Reading · 1 book');
    expect(listHeading({ sort: 'title', filter: 'all', shelf: 's1' }, 2, 'Tamil')).toBe('Tamil · 2 books · by title');
  });
  it('reads a saved shelf, and ignores a bad one', () => {
    expect(parseView({ sort: 'title', filter: 'all', shelf: 's1' }).shelf).toBe('s1');
    expect(parseView({ shelf: 5 }).shelf).toBeNull();
    expect(parseView({ shelf: '' }).shelf).toBeNull();
    expect(parseView({}).shelf).toBeNull();
  });
});
