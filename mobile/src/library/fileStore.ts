import * as Crypto from 'expo-crypto';
import * as FS from 'expo-file-system/legacy';
import { Book } from '../data/sampleBooks';
import { ImportDeps } from './importBook';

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

/** The stored EPUB as base64, for the reader. */
export const readBookBase64 = (book: Book): Promise<string> => {
  if (!book.filePath) return Promise.reject(new Error('This book has no file'));
  return FS.readAsStringAsync(book.filePath, { encoding: FS.EncodingType.Base64 });
};

/** Deletes the stored EPUB and cover of a removed book. */
export async function deleteBookFiles(book: Book): Promise<void> {
  for (const uri of [book.filePath, book.coverUri]) {
    if (uri) await FS.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  }
}
