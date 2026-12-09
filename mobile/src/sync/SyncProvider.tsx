import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, serverConfigured } from '../api/session';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { emptyAnnotations } from '../annotations/reducer';
import { useAuth } from '../auth/AuthProvider';
import { useRepo } from '../db/RepoContext';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { emptyState } from '../flashcards/reducer';
import { deleteBookFiles } from '../library/fileStore';
import { useLibrary } from '../library/LibraryProvider';
import { defaultSettings } from '../reader/readerSettings';
import { useReaderSettings } from '../reader/ReaderSettingsProvider';
import { needsAccountChoice } from './accountSwitch';
import { classifySyncError, emptySyncState, runSync, SyncState } from './engine';
import { AppData, applyRecords, capture, forgetBook as forgetBookRecord, replayEdits } from './records';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'failed';

type SyncValue = {
  status: SyncStatus;
  lastSyncedAt: number | null;
  syncNow: () => void;
  dismissFailure: () => void;
  setStatus: (s: SyncStatus) => void; // for demos and tests
  /** Set when another account's data is on this phone and the person must choose what to do with it. */
  pendingSwitch: { from: string; to: string } | null;
  resolveAccountSwitch: (choice: 'clean' | 'keep') => Promise<void>;
  cancelAccountSwitch: () => void;
  /** Call when a book is removed, so other phones drop their placeholder for it. */
  forgetBook: (bookId: string) => void;
};

const Ctx = createContext<SyncValue | null>(null);

/** Syncs when signed in: at start, on return to the app, after changes, and on "Sync now". */
export function SyncProvider({ children, initial = 'idle' }: { children: React.ReactNode; initial?: SyncStatus }) {
  const [status, setStatus] = useState<SyncStatus>(initial);
  const [lastSyncedAt, setLast] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null); // whose sync state is in memory
  const [pendingSwitch, setPending] = useState<{ from: string; to: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const loadToken = useRef(0);
  const { email, signOut } = useAuth();
  const repo = useRepo();
  const library = useLibrary();
  const flash = useFlashcards();
  const notes = useAnnotations();
  const reader = useReaderSettings();

  const data: AppData = { books: library.books, flash: flash.state, annotations: notes.state, settings: reader.settings };
  const latest = useRef(data);
  latest.current = data;
  const sync = useRef<SyncState>(emptySyncState);
  const owner = useRef<string | null>(null);
  const busy = useRef(false);
  const active = serverConfigured && email !== null;

  const save = useCallback(() => {
    if (owner.current) repo.saveSync(owner.current, sync.current).catch((e) => console.warn('Saving sync state failed', e));
  }, [repo]);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schedule = useRef(() => {});

  const syncNow = useCallback(async () => {
    const who = owner.current;
    if (!who || busy.current) return;
    busy.current = true;
    setStatus('syncing');
    try {
      const before = capture(sync.current, latest.current, new Date().toISOString());
      sync.current = before;
      const { state } = await runSync(before, api);
      if (owner.current !== who) return; // signed out while syncing
      const during = capture(before, latest.current, new Date().toISOString());
      sync.current = replayEdits(before, during, state);
      const now = latest.current;
      const next = applyRecords(sync.current, now);
      if (next.books !== now.books) library.dispatch({ type: 'replace', books: next.books });
      if (next.flash !== now.flash) flash.dispatch({ type: 'replace', state: next.flash });
      if (next.annotations !== now.annotations) notes.dispatch({ type: 'replace', state: next.annotations });
      if (next.settings !== now.settings) reader.patch(next.settings);
      latest.current = next;
      save();
      setLast(Date.now());
      setStatus('idle');
      // Edits made while this sync ran are still queued: send them soon.
      if (sync.current.dirty.length > state.dirty.length) schedule.current();
    } catch (e) {
      const why = classifySyncError(e);
      if (why === 'signedOut') signOut();
      setStatus(why === 'signedOut' ? 'idle' : why);
    } finally {
      busy.current = false;
    }
  }, [library.dispatch, flash.dispatch, notes.dispatch, reader.patch, save, signOut]);

  // One pending timer. Only a newer change restarts it.
  schedule.current = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(syncNow, 5000);
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Load this account's sync state, then sync once. If another account's data is on this phone, ask first.
  useEffect(() => {
    owner.current = null;
    const token = ++loadToken.current;
    setLoaded(null);
    setLast(null);
    setPending(null);
    if (!active || !email) return;
    (async () => {
      const dataOwner = await repo.loadDataOwner();
      if (token !== loadToken.current) return;
      if (needsAccountChoice(dataOwner, email, latest.current)) {
        setPending({ from: dataOwner as string, to: email });
        return; // nothing is synced until the person chooses
      }
      await repo.saveDataOwner(email);
      const s = await repo.loadSync(email);
      if (token !== loadToken.current) return;
      sync.current = s;
      owner.current = email;
      setLoaded(email);
      syncNow();
    })().catch(() => {
      if (token === loadToken.current) setStatus('failed');
    });
    return () => {
      loadToken.current++;
    };
  }, [active, email, repo, syncNow, retry]);

  const resolveAccountSwitch = useCallback(
    async (choice: 'clean' | 'keep') => {
      const p = pendingSwitch;
      if (!p) return;
      try {
        if (choice === 'clean') {
          await Promise.all(latest.current.books.map((b) => deleteBookFiles(b)));
          // Empty data goes into the database first, so a crash cannot leave the old data marked as the new account's.
          await Promise.all([repo.saveBooks([]), repo.saveFlash(emptyState), repo.saveAnnotations(emptyAnnotations), repo.saveReaderSettings(defaultSettings)]);
          library.dispatch({ type: 'replace', books: [] });
          flash.dispatch({ type: 'replace', state: emptyState });
          notes.dispatch({ type: 'replace', state: emptyAnnotations });
          reader.patch(defaultSettings);
        }
        await repo.deleteSync(p.from);
        await repo.saveDataOwner(p.to);
        setPending(null);
        setRetry((n) => n + 1);
      } catch {
        setStatus('failed');
      }
    },
    [pendingSwitch, repo, library.dispatch, flash.dispatch, notes.dispatch, reader.patch],
  );

  const cancelAccountSwitch = useCallback(() => {
    setPending(null);
    signOut();
  }, [signOut]);

  const forgetBook = useCallback(
    (bookId: string) => {
      if (!owner.current) return;
      sync.current = forgetBookRecord(sync.current, bookId, new Date().toISOString());
      save();
      schedule.current();
    },
    [save],
  );

  // Record each change when it happens (so its time is right), then sync shortly after.
  useEffect(() => {
    if (!loaded || busy.current) return;
    const next = capture(sync.current, latest.current, new Date().toISOString());
    if (next === sync.current) return;
    sync.current = next;
    save();
    schedule.current();
  }, [loaded, library.books, flash.state, notes.state, reader.settings, save]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncNow();
    });
    return () => sub.remove();
  }, [syncNow]);

  const dismissFailure = useCallback(() => setStatus((s) => (s === 'failed' ? 'idle' : s)), []);
  const value = useMemo(
    () => ({ status, lastSyncedAt, syncNow, dismissFailure, setStatus, pendingSwitch, resolveAccountSwitch, cancelAccountSwitch, forgetBook }),
    [status, lastSyncedAt, syncNow, dismissFailure, pendingSwitch, resolveAccountSwitch, cancelAccountSwitch, forgetBook],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSync(): SyncValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSync must be used inside SyncProvider');
  return v;
}
