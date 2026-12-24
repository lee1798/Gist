import type { AppData } from '../../sync/records';
import type { Shelf } from '../../shelves/reducer';
import type { ReadingDay } from '../stats/summary';
import { BackupError, backupFileName, buildBackup, Counts, countsOf, parseBackup, serializeBackup } from './backup';
import type { Backup } from './schema';

/** What the backup jobs need from the phone. The real ones are in services/backup/phoneBackup.ts; tests use fakes. */
export type BackupDeps = {
  writeTempFile: (name: string, text: string) => Promise<string>; // returns the file's uri
  shareFile: (uri: string, name: string) => Promise<void>;
  pickTextFile: () => Promise<string | null>; // null when the person closes the picker
  now: () => Date;
  appVersion?: string;
};

export const hasAnythingToBackUp = (d: AppData): boolean =>
  d.books.length > 0 || d.flash.cards.length > 0 || d.annotations.highlights.length > 0 || d.annotations.bookmarks.length > 0;

/** Writes the backup file and opens the phone's share sheet so the person can save it (Drive, email, files). */
export async function exportBackup(data: AppData, deps: BackupDeps, readingDays: ReadingDay[] = [], shelves: Shelf[] = []): Promise<{ fileName: string; counts: Counts }> {
  const backup = buildBackup(data, { now: deps.now(), appVersion: deps.appVersion, readingDays, shelves });
  const fileName = backupFileName(deps.now());
  const uri = await deps.writeTempFile(fileName, serializeBackup(backup));
  await deps.shareFile(uri, fileName);
  return { fileName, counts: countsOf(backup) };
}

/** Lets the person pick a file and checks it. Returns null if they cancel; throws BackupError for a bad file. */
export async function readBackupFile(deps: Pick<BackupDeps, 'pickTextFile'>): Promise<Backup | null> {
  const text = await deps.pickTextFile();
  if (text === null) return null;
  return parseBackup(text);
}

export { BackupError };
