import { useState } from 'react';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { backupErrorMessage, BackupError, BackupErrorCode, describeBackup, mergeBackup, restoreSummary } from '../interactors/backup/backup';
import { BackupDeps, exportBackup, hasAnythingToBackUp, readBackupFile } from '../interactors/backup/flows';
import type { Backup } from '../interactors/backup/schema';
import { useLibrary } from '../library/LibraryProvider';
import { useReaderSettings } from '../reader/ReaderSettingsProvider';
import { reportError } from '../services/crashReporting';
import { useShelves } from '../shelves/ShelvesProvider';
import { useReadingStats } from '../stats/ReadingStatsProvider';
import { phoneBackupDeps } from '../services/backup/phoneBackup';
import type { AppData } from '../sync/records';

export type BackupMessage = { kind: 'ok' | 'error'; text: string };

/** Everything the Backup screen knows and does, apart from drawing it. Decisions live in src/interactors/backup. */
export function useBackupPresenter(navigation: { goBack: () => void }, deps: BackupDeps = phoneBackupDeps) {
  const library = useLibrary();
  const flash = useFlashcards();
  const notes = useAnnotations();
  const reader = useReaderSettings();
  const reading = useReadingStats();
  const shelves = useShelves();
  const [busy, setBusy] = useState<'saving' | 'reading' | null>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [message, setMessage] = useState<BackupMessage | null>(null);

  const data = (): AppData => ({ books: library.books, flash: flash.state, annotations: notes.state, settings: reader.settings });

  const fail = (e: unknown, where: string) => {
    const code: BackupErrorCode | null = e instanceof BackupError ? e.code : null;
    if (code === null) reportError(e, where); // an unexpected failure, not a wrong file
    setMessage({ kind: 'error', text: code === null && where === 'backup-export' ? 'Couldn’t save the backup. Try again.' : backupErrorMessage(code) });
  };

  const saveBackup = async () => {
    setMessage(null);
    setPending(null);
    if (!hasAnythingToBackUp(data())) {
      setMessage({ kind: 'error', text: 'There is nothing to back up yet.' });
      return;
    }
    setBusy('saving');
    try {
      const out = await exportBackup(data(), deps, reading.state.days, shelves.state.shelves);
      setMessage({ kind: 'ok', text: `Backup ready: ${out.counts.books} books, ${out.counts.cards} words, ${out.counts.highlights} highlights. Save it somewhere safe, like Drive or email.` });
    } catch (e) {
      fail(e, 'backup-export');
    }
    setBusy(null);
  };

  const chooseFile = async () => {
    setMessage(null);
    setBusy('reading');
    try {
      const backup = await readBackupFile(deps);
      if (backup) setPending(backup);
    } catch (e) {
      fail(e, 'backup-read');
    }
    setBusy(null);
  };

  const confirmRestore = () => {
    if (!pending) return;
    const result = mergeBackup(data(), pending, reading.state.days, shelves.state.shelves);
    const changed = result.added.books + result.added.cards + result.added.highlights + result.added.bookmarks + result.updated.books + result.updated.cards > 0;
    const days = result.data.flash.reviewDates.length !== flash.state.reviewDates.length;
    if (changed || days) {
      library.dispatch({ type: 'replace', books: result.data.books });
      flash.dispatch({ type: 'replace', state: result.data.flash });
      notes.dispatch({ type: 'replace', state: result.data.annotations });
    }
    if (result.shelvesChanged) shelves.dispatch({ type: 'replace', state: { shelves: result.shelves } });
    if (result.readingChanged) reading.dispatch({ type: 'replace', days: result.readingDays });
    if (result.settingsRestored) reader.patch(result.data.settings);
    setPending(null);
    setMessage({ kind: 'ok', text: restoreSummary(result) });
  };

  return {
    busy,
    message,
    pendingDescription: pending ? describeBackup(pending) : null,
    saveBackup,
    chooseFile,
    confirmRestore,
    cancelRestore: () => setPending(null),
    close: () => navigation.goBack(),
  };
}
