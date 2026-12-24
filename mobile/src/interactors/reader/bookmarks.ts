import type { Bookmark } from '../../annotations/reducer';

/** The bookmark to toggle at the current place. */
export function buildBookmark(args: { bookId: string; cfi: string; chapter: string | undefined; progress: number; today: string }): Omit<Bookmark, 'id'> {
  const { bookId, cfi, chapter, progress, today } = args;
  return { bookId, locationKey: cfi, label: chapter || 'Bookmark', excerpt: `${Math.round(progress * 100)}% through the book`, createdAt: today };
}

export function isBookmarked(bookmarks: Bookmark[], bookId: string, cfi: string | undefined): boolean {
  return !!cfi && bookmarks.some((b) => b.bookId === bookId && b.locationKey === cfi);
}
