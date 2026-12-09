export type Bookmark = { id: string; bookId: string; locationKey: string; label: string; excerpt: string; createdAt: string };
export type Highlight = { id: string; bookId: string; locationKey: string; text: string; color: string; note?: string; label: string; createdAt: string };

export type AnnotationState = { bookmarks: Bookmark[]; highlights: Highlight[] };
export const emptyAnnotations: AnnotationState = { bookmarks: [], highlights: [] };

export const highlightColors = ['#F9B4CC', '#E0C3F0', '#FFD9A8', '#C9E8D5', '#BFD9F5'];

export type AnnotationAction =
  | { type: 'replace'; state: AnnotationState } // after a sync
  | { type: 'toggleBookmark'; bookmark: Omit<Bookmark, 'id'> }
  | { type: 'removeBookmark'; id: string }
  | { type: 'saveHighlight'; highlight: Omit<Highlight, 'id'> } // adds, or updates the one at the same place
  | { type: 'editNote'; id: string; note: string }
  | { type: 'removeHighlight'; id: string };

export function annotationReducer(state: AnnotationState, a: AnnotationAction): AnnotationState {
  switch (a.type) {
    case 'replace':
      return a.state;
    case 'toggleBookmark': {
      const { bookId, locationKey } = a.bookmark;
      const existing = state.bookmarks.find((b) => b.bookId === bookId && b.locationKey === locationKey);
      if (existing) return { ...state, bookmarks: state.bookmarks.filter((b) => b.id !== existing.id) };
      return { ...state, bookmarks: [...state.bookmarks, { ...a.bookmark, id: `bm-${bookId}-${locationKey}` }] };
    }
    case 'editNote': {
      const note = a.note.trim().slice(0, 4000);
      return { ...state, highlights: state.highlights.map((h) => (h.id !== a.id ? h : note ? { ...h, note } : { ...h, note: undefined })) };
    }
    case 'removeBookmark':
      return { ...state, bookmarks: state.bookmarks.filter((b) => b.id !== a.id) };
    case 'saveHighlight': {
      const h = { ...a.highlight, text: a.highlight.text.slice(0, 4000), ...(a.highlight.note ? { note: a.highlight.note.slice(0, 4000) } : {}) };
      const id = `hl-${h.bookId}-${h.locationKey}`;
      const rest = state.highlights.filter((x) => x.id !== id);
      return { ...state, highlights: [...rest, { ...h, id }] };
    }
    case 'removeHighlight':
      return { ...state, highlights: state.highlights.filter((h) => h.id !== a.id) };
  }
}

export const bookmarksFor = (s: AnnotationState, bookId: string) =>
  s.bookmarks.filter((b) => b.bookId === bookId).sort((a, b) => a.locationKey.localeCompare(b.locationKey, undefined, { numeric: true }));

export const highlightsFor = (s: AnnotationState, bookId: string) =>
  s.highlights.filter((h) => h.bookId === bookId).sort((a, b) => a.locationKey.localeCompare(b.locationKey, undefined, { numeric: true }));

export const highlightColorMap = (s: AnnotationState, bookId: string): Record<string, string> =>
  Object.fromEntries(highlightsFor(s, bookId).map((h) => [h.locationKey, h.color]));
