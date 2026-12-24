import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { Book } from '../data/sampleBooks';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { todayISO } from '../flashcards/scheduler';
import { buildBookmark, isBookmarked } from '../interactors/reader/bookmarks';
import { cardFromTranslation } from '../interactors/reader/cards';
import { backPressAction, orientationLockName, tapAction } from '../interactors/reader/controls';
import { largestInsets, positionLine, progressAction, ReaderLocation, tocIndexFor, toLocation } from '../interactors/reader/position';
import { buildHighlight, highlightsForEngine, Selection, translatablePhrase } from '../interactors/reader/selection';
import { BookSource, openBookSource } from '../library/fileStore';
import { useLibrary } from '../library/LibraryProvider';
import { loadLocations, saveLocations, SavedLocations } from '../library/locationsStore';
import { RootStackParamList } from '../navigation/types';
import { EpubViewHandle } from '../reader/EpubView';
import { publishSearch, registerSearcher } from '../reader/searchBridge';
import { readingThemes, resolveReadingTheme } from '../reader/readerSettings';
import { useReaderSettings } from '../reader/ReaderSettingsProvider';
import { useReadingRecorder } from './useReadingRecorder';
import { getToc, setToc } from '../reader/tocStore';
import { toEpubSettings } from '../reader/toEpubSettings';
import { useWordTranslation } from '../reader/useWordTranslation';
import { useTheme } from '../theme';
import { haptics } from '../ui/haptics';
import { useReduceMotion } from '../ui/useReduceMotion';

type Screen = Pick<NativeStackScreenProps<RootStackParamList, 'Reader'>, 'route' | 'navigation'>;

/**
 * Everything the EPUB reader screen knows and does, apart from drawing it.
 * The screen only draws what this returns and calls what it hands out. Decisions live in src/interactors/reader.
 */
export function useReaderPresenter({ route, navigation, book }: Screen & { book: Book }) {
  const { scheme } = useTheme();
  const realInsets = useSafeAreaInsets();
  const biggest = useRef({ top: 0, bottom: 0 });
  biggest.current = largestInsets(biggest.current, realInsets);
  const insets = { ...realInsets, ...biggest.current };

  const { dispatch: libraryDispatch } = useLibrary();
  const { settings, patch } = useReaderSettings();
  const { addCard, hasWord } = useFlashcards();
  const { state: ann, dispatch: annDispatch } = useAnnotations();
  const tr = useWordTranslation();
  const recordMove = useReadingRecorder(book.id);
  const epub = useRef<EpubViewHandle>(null);
  const startCfi = useRef(book.lastCfi); // only used when the book first opens

  const [source, setSource] = useState<BookSource | null>(null);
  const [savedLocations, setSavedLocations] = useState<SavedLocations | undefined>();
  const reduceMotion = useReduceMotion();
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [loc, setLoc] = useState<ReaderLocation | null>(null);
  const [controls, setControls] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sentence, setSentence] = useState<string | undefined>();

  useEffect(() => {
    let off = false;
    Promise.all([openBookSource(book), loadLocations(book.id)])
      .then(([d, saved]) => {
        if (off) return;
        setSavedLocations(saved);
        setSource(d);
      })
      .catch(() => !off && setError('Couldn’t open this book file. Try removing it and importing it again.'));
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.filePath]);

  // Same object between renders unless something really changed, so the engine is not told again and again.
  const epubSettings = useMemo(
    () => toEpubSettings(settings, { top: insets.top + 16, bottom: insets.bottom + 28 }, scheme, reduceMotion),
    [settings, insets.top, insets.bottom, scheme, reduceMotion],
  );
  const page = readingThemes[resolveReadingTheme(settings.theme, scheme)];

  const [selected, setSelected] = useState<Selection | null>(null);
  useEffect(() => {
    if (ready) epub.current?.showHighlights(highlightsForEngine(ann.highlights, book.id));
  }, [ready, ann.highlights, book.id]);
  const [note, setNote] = useState('');
  const endSelection = useCallback(() => {
    setSelected(null);
    setNote('');
    epub.current?.clearSelection();
  }, []);
  const highlight = (color: string) => {
    if (!selected) return;
    annDispatch({ type: 'saveHighlight', highlight: buildHighlight({ bookId: book.id, selection: selected, color, note, chapter: loc?.chapter, today: todayISO() }) });
    endSelection();
  };

  // The server translates a word or a short phrase (up to six words).
  const phrase = translatablePhrase(selected);
  const translateSelected = () => {
    if (!selected || !phrase) return;
    setSentence(undefined);
    tr.open(phrase, selected.cfi);
    endSelection();
  };

  // The orientation setting applies while reading; leaving the reader goes back to portrait.
  useEffect(() => {
    const wanted = ScreenOrientation.OrientationLock[orientationLockName(settings.orientation)];
    ScreenOrientation.lockAsync(wanted).catch(() => undefined);
  }, [settings.orientation]);
  useEffect(
    () => () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
    },
    [],
  );

  // The engine reads Pages or Scroll only when it opens, so a change reopens it at the same place.
  const flow = useRef(settings.pageTurn);
  if (flow.current !== settings.pageTurn) {
    flow.current = settings.pageTurn;
    startCfi.current = loc?.cfi ?? startCfi.current;
    if (ready) setReady(false); // draw highlights again once the book reopens
  }

  // Lets the Search screen (opened on top of this one) search this book.
  useEffect(() => {
    if (!ready) return;
    return registerSearcher(book.id, {
      start: (query, id) => epub.current?.search(query, id),
      cancel: () => epub.current?.cancelSearch(),
    });
  }, [ready, book.id]);

  // Jump from Contents or Bookmarks and notes.
  const jumpTarget = route.params.jumpToCfi ?? route.params.jumpToHref;
  useEffect(() => {
    if (ready && jumpTarget) epub.current?.goTo(jumpTarget);
  }, [ready, jumpTarget]);

  const onRelocated = useCallback(
    (info: ReaderLocation & { atStart: boolean; atEnd: boolean }) => {
      setLoc(toLocation(info));
      recordMove(info.place ?? null);
      const action = progressAction(book.id, info, todayISO());
      if (action) libraryDispatch(action);
    },
    [book.id, libraryDispatch, recordMove],
  );

  const closeAll = useCallback(() => {
    tr.close();
    setSettingsOpen(false);
    epub.current?.clearSelection();
  }, [tr]);

  const anyOverlay = tr.isOpen || settingsOpen;

  // Keep the screen on while reading, so it does not go dark in the middle of a page.
  useKeepAwake();

  // Android back button: first close what is open on top of the page, then leave the book.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      switch (backPressAction({ hasSelection: !!selected, overlayOpen: anyOverlay, controlsVisible: controls })) {
        case 'end-selection':
          endSelection();
          return true;
        case 'close-overlays':
          closeAll();
          return true;
        case 'hide-controls':
          setControls(false);
          return true;
        default:
          return false;
      }
    });
    return () => sub.remove();
  }, [selected, anyOverlay, controls, closeAll, endSelection]);

  const progress = loc?.percentage ?? book.progress;
  const bookmarked = isBookmarked(ann.bookmarks, book.id, loc?.cfi);
  const toggleBookmark = () => {
    if (!loc) return;
    annDispatch({ type: 'toggleBookmark', bookmark: buildBookmark({ bookId: book.id, cfi: loc.cfi, chapter: loc.chapter, progress, today: todayISO() }) });
  };

  const saved = tr.state.status === 'ok' && hasWord(tr.state.data.word);
  const onSaveCard = () => {
    if (tr.state.status !== 'ok') return;
    haptics.success();
    addCard(cardFromTranslation(tr.state.data, book.title, sentence));
  };

  return {
    // what to draw
    book,
    settings,
    page,
    insets,
    epubSettings,
    source,
    savedLocations,
    startCfi: startCfi.current,
    error,
    ready,
    controls,
    settingsOpen,
    selected,
    note,
    phrase,
    progress,
    bookmarked,
    saved,
    anyOverlay,
    chapterLabel: loc?.chapter || book.author,
    place: loc?.place ?? null,
    places: loc?.places ?? null,
    positionText: positionLine(loc, settings.pageTurn, progress),
    tocIndex: tocIndexFor(getToc(book.id), loc?.chapter),
    translation: tr,
    epub,
    // what the screen can ask for
    setNote,
    patchSettings: patch,
    endSelection,
    highlight,
    translateSelected,
    toggleBookmark,
    onSaveCard,
    closeAll,
    goBack: () => navigation.goBack(),
    openContents: () => navigation.navigate('Contents', { bookId: book.id, current: tocIndexFor(getToc(book.id), loc?.chapter) }),
    openSearch: () => navigation.navigate('SearchInBook', { bookId: book.id }),
    openNotes: () => navigation.navigate('Notes', { bookId: book.id }),
    openSettings: () => {
      setControls(false);
      setSettingsOpen(true);
    },
    openFonts: () => {
      setSettingsOpen(false);
      navigation.navigate('FontPicker');
    },
    // what the page engine reports
    engine: {
      onLocationsReady: (v: { key: string; json: string }) => saveLocations(book.id, v),
      onLoaded: (info: { toc: { label: string; href: string }[] }) => {
        setToc(book.id, info.toc);
        setReady(true);
      },
      onRelocated,
      onSearchResults: ({ id, results }: { id: number; results: { cfi: string; excerpt: string; chapter: string }[] }) => publishSearch(book.id, { type: 'results', id, results }),
      onSearchDone: ({ id, total }: { id: number; total: number }) => publishSearch(book.id, { type: 'done', id, total }),
      onWord: ({ word, cfi, sentence: s }: { word: string; cfi: string; sentence: string }) => {
        setControls(false);
        setSettingsOpen(false);
        setSentence(s);
        tr.open(word, cfi, s);
      },
      onForeignWord: (w: string) => {
        setControls(false);
        setSettingsOpen(false);
        tr.showForeign(w);
      },
      onSelected: (s: Selection) => {
        setControls(false);
        setNote('');
        setSelected(s);
      },
      onTap: (zone: 'left' | 'center' | 'right') => {
        setSelected(null);
        if (tapAction(zone, anyOverlay) === 'toggle-controls') setControls((c) => !c);
        else closeAll(); // the side taps already turned the page
      },
      onError: () => setError('This book could not be opened. The file may be damaged or protected.'),
    },
  };
}
