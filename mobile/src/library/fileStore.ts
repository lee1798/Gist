import * as Crypto from 'expo-crypto';
import * as FS from 'expo-file-system/legacy';
import { Book } from '../data/sampleBooks';
import { base64ToBytes } from './base64';
import { deleteLocations } from './locationsStore';
import { BIG_BOOK_BYTES, ImportDeps } from './importBook';

const booksDir = () => `${FS.documentDirectory}books/`;
const coversDir = () => `${FS.documentDirectory}covers/`;

async function ensureDir(dir: string) {
  const info = await FS.getInfoAsync(dir);
  if (!info.exists) await FS.makeDirectoryAsync(dir, { intermediates: true });
}

/** Real phone implementation of the import steps (files kept in the app's own storage). */
export const fileDeps: ImportDeps = {
  readBase64: (uri) => FS.readAsStringAsync(uri, { encoding: FS.EncodingType.Base64 }),
  sha256: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text, { encoding: Crypto.CryptoEncoding.HEX }),
  async fileSize(uri) {
    const info = await FS.getInfoAsync(uri);
    return info.exists && 'size' in info ? info.size : 0;
  },
  async readRange(uri, offset, length) {
    const b64 = await FS.readAsStringAsync(uri, { encoding: FS.EncodingType.Base64, position: offset, length });
    return base64ToBytes(b64);
  },
  async copyBook(fromUri, id) {
    await ensureDir(booksDir());
    const to = `${booksDir()}${id}.epub`;
    await FS.copyAsync({ from: fromUri, to });
    return to;
  },
  async saveCover(id, ext, base64) {
    await ensureDir(coversDir());
    const to = `${coversDir()}${id}.${ext}`;
    await FS.writeAsStringAsync(to, base64, { encoding: FS.EncodingType.Base64 });
    return to;
  },
};

/** The stored EPUB as base64, for the reader. Only for small books. */
export const readBookBase64 = (book: Book): Promise<string> => {
  if (!book.filePath) return Promise.reject(new Error('This book has no file'));
  return FS.readAsStringAsync(book.filePath, { encoding: FS.EncodingType.Base64 });
};

export type BookSource = { kind: 'base64'; data: string } | { kind: 'lazy'; size: number; read: (offset: number, length: number) => Promise<string> };

/** Small books are handed to the reader whole; big ones are read in pieces while reading. */
export async function openBookSource(book: Book): Promise<BookSource> {
  if (!book.filePath) throw new Error('This book has no file');
  const uri = book.filePath;
  const info = await FS.getInfoAsync(uri);
  const size = info.exists && 'size' in info ? info.size : 0;
  if (size >= BIG_BOOK_BYTES) {
    return { kind: 'lazy', size, read: (offset, length) => FS.readAsStringAsync(uri, { encoding: FS.EncodingType.Base64, position: offset, length }) };
  }
  return { kind: 'base64', data: await readBookBase64(book) };
}

/** Deletes the stored EPUB and cover of a removed book. */
export async function deleteBookFiles(book: Book): Promise<void> {
  for (const uri of [book.filePath, book.coverUri]) {
    if (uri) await FS.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  }
  await deleteLocations(book.id);
}
