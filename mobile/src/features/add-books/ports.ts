import { Directory, File, Paths } from 'expo-file-system';
import type { Entry, ImportPorts } from '../../interactors/import/importBooks';
import { extractText, toEpub } from '../../interactors/import/toEpub';

import type { Book } from '../../interactors/library/library';
export type LibraryBook = Book;

const booksDir = new Directory(Paths.document, 'added-books');
const fontsDir = new Directory(Paths.document, 'fonts');
const index = new File(Paths.document, 'added-books.json');

export async function loadBooks(): Promise<LibraryBook[]> {
  return index.exists ? JSON.parse(await index.text()) : [];
}

export const toEntry = (item: File | Directory): Entry => ({
  uri: item.uri,
  name: item.name,
  size: item instanceof File ? item.size ?? 0 : 0,
  isDirectory: item instanceof Directory,
});

export const bookUri = (b: LibraryBook) => new File(booksDir, b.file).uri;

export const ports: ImportPorts = {
  list: async (uri) => new Directory(uri).list().map(toEntry),
  read: (uri) => new File(uri).bytes(),
  freeSpace: async () => Paths.availableDiskSpace,
  isDuplicate: async (base, size) =>
    (await loadBooks()).some((b) => b.title === base && b.size === size) ||
    (fontsDir.exists && fontsDir.list().some((f) => f instanceof File && f.name.startsWith(`${base}.`) && f.size === size)),
  save: async (name, bytes) => {
    const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
    const title = name.slice(0, name.lastIndexOf('.'));
    if (ext === 'ttf' || ext === 'otf') {
      // TrueType/OpenType signature check; anything else counts as damaged.
      const tag = String.fromCharCode(...bytes.slice(0, 4));
      if (tag !== 'OTTO' && tag !== 'true' && tag !== '\0\x01\0\0') throw new Error('not a font');
      fontsDir.create({ intermediates: true, idempotent: true });
      new File(fontsDir, name).write(bytes);
      return;
    }
    if (ext === 'pdf' && String.fromCharCode(...bytes.slice(0, 4)) !== '%PDF') throw new Error('not a PDF');
    if (ext === 'epub' && !(bytes[0] === 0x50 && bytes[1] === 0x4b)) throw new Error('not an EPUB');
    const data = ext === 'epub' || ext === 'pdf' ? bytes : ext === 'fb2' || ext === 'docx'
      ? toEpub(title, extractText(ext, bytes), false)
      : toEpub(title, bytes, ext !== 'txt');
    booksDir.create({ intermediates: true, idempotent: true });
    const file = `${Date.now()}-${Math.floor(Math.random() * 1e6)}.${ext === 'pdf' ? 'pdf' : 'epub'}`;
    new File(booksDir, file).write(data);
    index.write(JSON.stringify([...(await loadBooks()), { file, title, sourceName: name, size: bytes.length, addedAt: Date.now() }]));
  },
};

// Folders the reader assigned to each tab, kept between launches.
const tabsFile = new File(Paths.document, 'folder-tabs.json');
export const TABS = ['Downloads', 'Documents', 'SD card'] as const;
export async function loadTabs(): Promise<Record<string, Entry>> {
  return tabsFile.exists ? JSON.parse(await tabsFile.text()) : {};
}
export const saveTabs = (tabs: Record<string, Entry>) => tabsFile.write(JSON.stringify(tabs));
