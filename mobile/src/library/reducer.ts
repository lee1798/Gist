import { Book } from '../data/sampleBooks';

export type LibraryAction =
  | { type: 'replace'; books: Book[] } // after a sync
  | { type: 'add'; book: Book }
  | { type: 'remove'; id: string }
  | { type: 'markFinished'; id: string; today: string }
  | { type: 'setProgress'; id: string; progress: number; cfi?: string; today: string };

export function libraryReducer(books: Book[], a: LibraryAction): Book[] {
  switch (a.type) {
    case 'replace':
      return a.books;
    case 'add': {
      const i = books.findIndex((b) => b.id === a.book.id);
      if (i < 0) return [...books, a.book];
      const old = books[i];
      if (old.filePath || !a.book.filePath) return books; // already here
      // The file of a book that came from another phone: keep the reading place, add the file.
      const joined = {
        ...old, ...a.book, progress: old.progress,
        ...(old.lastCfi ? { lastCfi: old.lastCfi } : {}),
        ...(old.lastReadAt ? { lastReadAt: old.lastReadAt } : {}),
      };
      return books.map((b, j) => (j === i ? joined : b));
    }
    case 'remove':
      return books.filter((b) => b.id !== a.id);
    case 'setProgress': {
      const progress = Math.max(0, Math.min(1, a.progress));
      const target = books.find((b) => b.id === a.id);
      if (!target || (target.progress === progress && target.lastCfi === a.cfi && target.lastReadAt === a.today)) return books; // nothing changed
      return books.map((b) => (b.id === a.id ? { ...b, progress, lastReadAt: a.today, ...(a.cfi ? { lastCfi: a.cfi } : {}) } : b));
    }
    case 'markFinished':
      return books.map((b) => (b.id === a.id ? { ...b, progress: 1, lastReadAt: a.today } : b));
  }
}
