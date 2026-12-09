// Connects the Search screen to the reader that is still open underneath it.
export type SearchHit = { cfi: string; excerpt: string; chapter: string };
export type SearchEvent = { type: 'results'; id: number; results: SearchHit[] } | { type: 'done'; id: number; total: number };

export type Searcher = { start: (query: string, id: number) => void; cancel: () => void };

const searchers = new Map<string, Searcher>();
const listeners = new Map<string, Set<(e: SearchEvent) => void>>();

/** The reader calls this while it is open. Returns a function that removes it again. */
export function registerSearcher(bookId: string, s: Searcher): () => void {
  searchers.set(bookId, s);
  return () => {
    if (searchers.get(bookId) === s) searchers.delete(bookId);
  };
}

export const getSearcher = (bookId: string): Searcher | undefined => searchers.get(bookId);

export function subscribeSearch(bookId: string, fn: (e: SearchEvent) => void): () => void {
  const set = listeners.get(bookId) ?? new Set();
  set.add(fn);
  listeners.set(bookId, set);
  return () => {
    set.delete(fn);
  };
}

export function publishSearch(bookId: string, e: SearchEvent) {
  listeners.get(bookId)?.forEach((fn) => fn(e));
}
