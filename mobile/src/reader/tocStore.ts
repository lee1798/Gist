import type { TocItem } from './EpubView';

// The reader learns a book's table of contents when it opens; the Contents screen reads it from here.
const store = new Map<string, TocItem[]>();

export const setToc = (bookId: string, toc: TocItem[]) => {
  store.set(bookId, toc);
};
export const getToc = (bookId: string): TocItem[] | undefined => store.get(bookId);
