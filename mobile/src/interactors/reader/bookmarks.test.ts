import { buildBookmark, isBookmarked } from './bookmarks';

describe('buildBookmark', () => {
  it('describes the place by chapter and percentage', () => {
    expect(buildBookmark({ bookId: 'b', cfi: 'c1', chapter: 'One', progress: 0.456, today: '2026-12-15' })).toEqual({
      bookId: 'b', locationKey: 'c1', label: 'One', excerpt: '46% through the book', createdAt: '2026-12-15',
    });
  });
  it('falls back to "Bookmark" without a chapter', () => {
    expect(buildBookmark({ bookId: 'b', cfi: 'c1', chapter: '', progress: 0, today: 'd' }).label).toBe('Bookmark');
    expect(buildBookmark({ bookId: 'b', cfi: 'c1', chapter: undefined, progress: 1, today: 'd' }).excerpt).toBe('100% through the book');
  });
});

describe('isBookmarked', () => {
  const marks = [{ id: '1', bookId: 'a', locationKey: 'c1', label: '', excerpt: '', createdAt: '' }];
  it('is true only for the same book and place', () => {
    expect(isBookmarked(marks, 'a', 'c1')).toBe(true);
    expect(isBookmarked(marks, 'a', 'c2')).toBe(false);
    expect(isBookmarked(marks, 'b', 'c1')).toBe(false);
  });
  it('is false before the reader has a location', () => expect(isBookmarked(marks, 'a', undefined)).toBe(false));
});
