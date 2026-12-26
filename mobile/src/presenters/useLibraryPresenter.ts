import { useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Book } from '../data/sampleBooks';
import { todayISO } from '../flashcards/scheduler';
import { openBookAction, showSyncFailure, syncBanner } from '../interactors/library/actions';
import { applyView, filterCounts, normalizeView, SortKey } from '../interactors/library/view';
import { booksOnShelf, checkShelfName, newShelfId, shelfCounts } from '../interactors/shelves/shelves';
import { importCandidates, importErrorCode, importErrorNotice, importResultNotice, shouldReportImportError } from '../interactors/library/importing';
import { deleteBookFiles, fileDeps } from '../library/fileStore';
import { importEpub } from '../library/importBook';
import { useLibrary } from '../library/LibraryProvider';
import { RootStackParamList } from '../navigation/types';
import { reportError } from '../services/crashReporting';
import { useShelves } from '../shelves/ShelvesProvider';
import { useLibraryView } from '../state/LibraryViewProvider';
import { useSync } from '../sync/SyncProvider';

type Nav = Pick<NativeStackNavigationProp<RootStackParamList>, 'navigate'>;

/** Everything the Library tab knows and does, apart from drawing it. Decisions live in src/interactors/library. */
export function useLibraryPresenter(navigation: Nav) {
  const { books, dispatch } = useLibrary();
  const { status, dismissFailure, syncNow, forgetBook } = useSync();
  const { view: savedView, setSort, setFilter, setShelf, reset } = useLibraryView();
  const { state: shelvesState, dispatch: shelvesDispatch } = useShelves();
  const [sortOpen, setSortOpen] = useState(false);
  const [shelfSheetOpen, setShelfSheetOpen] = useState(false);
  const [shelvesFor, setShelvesFor] = useState<Book | null>(null);
  // A saved view can name a shelf that was deleted since: that counts as the whole library.
  const shelfList = shelvesState.shelves;
  const view = normalizeView(savedView, shelfList);
  const activeShelf = shelfList.find((s) => s.id === view.shelf);
  const [addOpen, setAddOpen] = useState(false);
  const [optionsFor, setOptionsFor] = useState<Book | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importStep, setImportStep] = useState(1);
  const importCancelled = useRef(false);

  // `expectId` is set when the file is being supplied for a book that came from another phone.
  const importBook = async (expectId?: string) => {
    setAddOpen(false);
    try {
      // '*/*' because some Android pickers grey out .epub files; the file name is checked after.
      const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets?.[0]) return;
      importCancelled.current = false;
      setImportStep(1);
      setImporting(true);
      const out = await importEpub(picked.assets[0], importCandidates(books), fileDeps, { expectId, onStep: setImportStep, isCancelled: () => importCancelled.current });
      if (out.status === 'added') dispatch({ type: 'add', book: out.book });
      setNotice(importResultNotice(out, books));
    } catch (e) {
      const code = importErrorCode(e);
      if (shouldReportImportError(code)) reportError(e, 'import-book'); // an unexpected failure, not a user mistake
      setNotice(importErrorNotice(code));
    }
    setImporting(false);
    setTimeout(() => setNotice(null), 3500);
  };

  const removeBook = (b: Book) => {
    dispatch({ type: 'remove', id: b.id });
    shelvesDispatch({ type: 'removeBook', bookId: b.id });
    deleteBookFiles(b);
    forgetBook(b.id);
  };

  return {
    books: applyView(books, view, shelfList), // what the list shows
    total: books.length, // what the library holds
    view,
    counts: filterCounts(booksOnShelf(books, activeShelf)),
    shelfName: activeShelf?.name,
    shelfOptions: shelfList.map((s) => ({ id: s.id, name: s.name, count: shelfCounts(shelfList, books)[s.id] })),
    shelfSheetOpen,
    openShelfSheet: () => setShelfSheetOpen(true),
    closeShelfSheet: () => setShelfSheetOpen(false),
    chooseShelf: (id: string | null) => {
      setShelf(id);
      setShelfSheetOpen(false);
    },
    manageShelves: () => {
      setShelfSheetOpen(false);
      navigation.navigate('Shelves');
    },
    shelvesFor,
    openBookShelves: (b: Book) => setShelvesFor(b),
    closeBookShelves: () => setShelvesFor(null),
    bookShelfChoices: shelvesFor ? shelfList.map((s) => ({ id: s.id, name: s.name, checked: s.bookIds.includes(shelvesFor.id) })) : [],
    toggleBookShelf: (shelfId: string) => {
      if (shelvesFor) shelvesDispatch({ type: 'toggleBook', shelfId, bookId: shelvesFor.id });
    },
    /** Makes a shelf and puts the book on it. Returns a message to show when the name is not allowed, or null when done. */
    createShelfForBook: (rawName: string): string | null => {
      const check = checkShelfName(rawName, shelfList);
      if (!check.ok) return check.message;
      const id = newShelfId(shelfList);
      shelvesDispatch({ type: 'create', id, name: check.name });
      if (shelvesFor) shelvesDispatch({ type: 'toggleBook', shelfId: id, bookId: shelvesFor.id });
      return null;
    },
    sortOpen,
    openSort: () => setSortOpen(true),
    closeSort: () => setSortOpen(false),
    chooseSort: (key: SortKey) => {
      setSort(key);
      setSortOpen(false);
    },
    setFilter,
    resetView: reset,
    banner: syncBanner(status),
    notice,
    importing,
    importStep,
    addOpen,
    optionsFor,
    syncFailureShowing: showSyncFailure(status, !!notice),
    openBook: (b: Book) => (openBookAction(b) === 'choose-file' ? importBook(b.id) : navigation.navigate('Reader', { bookId: b.id })),
    openAddSheet: () => setAddOpen(true),
    closeAddSheet: () => setAddOpen(false),
    importFromSheet: () => importBook(),
    browseFromSheet: () => {
      setAddOpen(false);
      navigation.navigate('AddBooks');
    },
    scanFromSheet: () => {
      setAddOpen(false);
      navigation.navigate('Scan');
    },
    openSearch: () => navigation.navigate('LibrarySearch'),
    openScan: () => navigation.navigate('Scan'),
    showOptions: setOptionsFor,
    shelvesFromOptions: (b: Book) => {
      setOptionsFor(null);
      setShelvesFor(b);
    },
    closeOptions: () => setOptionsFor(null),
    markFinished: (b: Book) => dispatch({ type: 'markFinished', id: b.id, today: todayISO() }),
    removeBook,
    cancelImport: () => {
      importCancelled.current = true;
    },
    retrySync: () => {
      dismissFailure();
      syncNow();
    },
  };
}
