import * as FS from 'expo-file-system/legacy';

/** The page numbers of a book, worked out once for a font size and layout, then saved on the phone. */
export type SavedLocations = { key: string; json: string };

const dir = () => `${FS.documentDirectory}locations/`;
const fileFor = (bookId: string) => `${dir()}${bookId.replace(/[^\w-]/g, '_')}.json`;

export async function loadLocations(bookId: string): Promise<SavedLocations | undefined> {
  try {
    const text = await FS.readAsStringAsync(fileFor(bookId));
    const v = JSON.parse(text);
    return typeof v?.key === 'string' && typeof v?.json === 'string' ? v : undefined;
  } catch {
    return undefined; // nothing saved yet
  }
}

export async function saveLocations(bookId: string, value: SavedLocations): Promise<void> {
  try {
    await FS.makeDirectoryAsync(dir(), { intermediates: true });
    await FS.writeAsStringAsync(fileFor(bookId), JSON.stringify(value));
  } catch {
    // page numbers are rebuilt next time, nothing is lost
  }
}

export const deleteLocations = (bookId: string) => FS.deleteAsync(fileFor(bookId), { idempotent: true }).catch(() => undefined);
