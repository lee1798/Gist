import { annotationReducer, bookmarksFor, emptyAnnotations, highlightColorMap, highlightsFor } from './reducer';

const bm = (loc: string, bookId = 'b1') => ({ bookId, locationKey: loc, label: 'Chapter 3', excerpt: 'text', createdAt: '2026-12-05' });
const hl = (loc: string, color = '#F9B4CC', note?: string, bookId = 'b1') => ({ bookId, locationKey: loc, text: 'regret', color, note, label: 'Chapter 3', createdAt: '2026-12-05' });

describe('bookmarks', () => {
  it('adds a bookmark, and a second toggle at the same place removes it', () => {
    let s = annotationReducer(emptyAnnotations, { type: 'toggleBookmark', bookmark: bm('2') });
    expect(s.bookmarks).toHaveLength(1);
    s = annotationReducer(s, { type: 'toggleBookmark', bookmark: bm('2') });
    expect(s.bookmarks).toHaveLength(0);
  });

  it('keeps bookmarks of different books apart and sorted by place', () => {
    let s = annotationReducer(emptyAnnotations, { type: 'toggleBookmark', bookmark: bm('10') });
    s = annotationReducer(s, { type: 'toggleBookmark', bookmark: bm('2') });
    s = annotationReducer(s, { type: 'toggleBookmark', bookmark: bm('1', 'b2') });
    expect(bookmarksFor(s, 'b1').map((b) => b.locationKey)).toEqual(['2', '10']);
    expect(bookmarksFor(s, 'b2')).toHaveLength(1);
  });

  it('removes a bookmark by id', () => {
    let s = annotationReducer(emptyAnnotations, { type: 'toggleBookmark', bookmark: bm('2') });
    s = annotationReducer(s, { type: 'removeBookmark', id: s.bookmarks[0].id });
    expect(s.bookmarks).toHaveLength(0);
  });
});

describe('highlights', () => {
  it('saves a highlight, and saving at the same place updates it', () => {
    let s = annotationReducer(emptyAnnotations, { type: 'saveHighlight', highlight: hl('1-3') });
    s = annotationReducer(s, { type: 'saveHighlight', highlight: hl('1-3', '#E0C3F0', 'new word') });
    expect(s.highlights).toHaveLength(1);
    expect(s.highlights[0]).toMatchObject({ color: '#E0C3F0', note: 'new word' });
  });

  it('builds a colour map for one book', () => {
    let s = annotationReducer(emptyAnnotations, { type: 'saveHighlight', highlight: hl('1-3') });
    s = annotationReducer(s, { type: 'saveHighlight', highlight: hl('2-1', '#C9E8D5', undefined, 'b2') });
    expect(highlightColorMap(s, 'b1')).toEqual({ '1-3': '#F9B4CC' });
    expect(highlightsFor(s, 'b2')).toHaveLength(1);
  });

  it('removes a highlight', () => {
    let s = annotationReducer(emptyAnnotations, { type: 'saveHighlight', highlight: hl('1-3') });
    s = annotationReducer(s, { type: 'removeHighlight', id: s.highlights[0].id });
    expect(s.highlights).toHaveLength(0);
  });
});

describe('editNote', () => {
  const h = { bookId: 'b', locationKey: 'k', text: 't', color: '#F9B4CC', label: 'L', createdAt: '2026-12-08' };
  const withOne = annotationReducer(emptyAnnotations, { type: 'saveHighlight', highlight: h });
  it('sets, changes and clears a note', () => {
    const id = withOne.highlights[0].id;
    const set = annotationReducer(withOne, { type: 'editNote', id, note: '  hello ' });
    expect(set.highlights[0].note).toBe('hello');
    expect(annotationReducer(set, { type: 'editNote', id, note: '' }).highlights[0].note).toBeUndefined();
  });
});
