import { Directory, File, Paths } from 'expo-file-system';
import { epubInfo, Book, Shelf } from '../../interactors/library/library';
import { extensionOf } from '../../interactors/import/fileTypes';
import { Entry, importBooks } from '../../interactors/import/importBooks';
import { bookUri, loadBooks, ports, toEntry } from './ports';

const booksFile = new File(Paths.document, 'added-books.json');
const shelvesFile = new File(Paths.document, 'shelves.json');
const coversDir = new Directory(Paths.document, 'covers');

export const saveBooks = (books: Book[]) => booksFile.write(JSON.stringify(books));
export const saveShelves = (s: Shelf[]) => shelvesFile.write(JSON.stringify(s));
export const loadShelves = async (): Promise<Shelf[]> => (shelvesFile.exists ? JSON.parse(await shelvesFile.text()) : []);
export const isMissing = (b: Book) => !new File(bookUri(b)).exists;

/** Call from the reader: updateBook(file, { progress: 0.42 }). */
export async function updateBook(file: string, patch: Partial<Book>) {
  saveBooks((await loadBooks()).map((b) => (b.file === file ? { ...b, ...patch } : b)));
}

/** Only ever deletes the app's own copies, never the reader's original files. */
export async function removeBooks(ids: string[]) {
  const books = await loadBooks();
  for (const b of books.filter((x) => ids.includes(x.file))) {
    if (!isMissing(b)) new File(bookUri(b)).delete();
    if (b.cover) { const c = new File(b.cover); if (c.exists) c.delete(); }
  }
  saveBooks(books.filter((b) => !ids.includes(b.file)));
  saveShelves((await loadShelves()).map((s) => ({ ...s, bookIds: s.bookIds.filter((i) => !ids.includes(i)) })));
}

/** Fills in authors and covers one book at a time, remembering which were tried. */
export async function updateCovers(onDone: () => void) {
  for (const b of (await loadBooks()).filter((x) => !x.coverChecked && !x.file.endsWith('.pdf') && !isMissing(x))) {
    const patch: Partial<Book> = { coverChecked: true, addedAt: b.addedAt ?? Date.now() };
    try {
      const info = epubInfo(await new File(bookUri(b)).bytes());
      patch.author = b.author ?? info.author;
      if (info.cover) {
        coversDir.create({ intermediates: true, idempotent: true });
        const f = new File(coversDir, `${b.file}.${info.cover.ext}`);
        f.write(info.cover.data);
        patch.cover = f.uri;
      }
    } catch { /* damaged book: keeps the default cover */ }
    await updateBook(b.file, patch);
    onDone();
  }
}

const WANTED = new Set(['epub', 'txt', 'htm', 'html', 'fb2', 'docx', 'pdf']);

/** Throws if any folder can't be read, so a lost permission never looks like "all files deleted". */
function walk(uri: string): Entry[] {
  return new Directory(uri).list().map(toEntry).flatMap((e) => (e.isDirectory ? walk(e.uri) : WANTED.has(extensionOf(e.name)) ? [e] : []));
}

/** Makes a folder shelf match its folder: new files are added, deleted files leave the library. */
export async function refreshFolderShelf(shelf: Shelf, cancelled: () => boolean = () => false) {
  if (!shelf.folderUri) return;
  const files = walk(shelf.folderUri);
  const key = (name: string, size: number) => `${name}|${size}`;
  const present = new Set(files.map((f) => key(f.name, f.size)));
  const before = new Set((await loadBooks()).map((b) => b.file));
  // One file at a time, so a cancel takes effect between books and removes nothing.
  for (const f of files) {
    if (cancelled()) return;
    await importBooks([f], WANTED, WANTED, ports);
  }
  const books = (await loadBooks()).map((b) =>
    present.has(key(b.sourceName, b.size)) && !before.has(b.file) ? { ...b, folderShelf: shelf.id } : b,
  );
  saveBooks(books);
  const gone = books.filter((b) => b.folderShelf === shelf.id && !b.cloudCopy && !present.has(key(b.sourceName, b.size))).map((b) => b.file);
  const ids = books.filter((b) => present.has(key(b.sourceName, b.size))).map((b) => b.file);
  saveShelves((await loadShelves()).map((s) => (s.id === shelf.id ? { ...s, bookIds: ids, changedAt: Date.now() } : s)));
  if (gone.length) await removeBooks(gone);
}
