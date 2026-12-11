import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, Share, TextInput, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { highlightColors } from '../annotations/reducer';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { AppText } from '../components/AppText';
import { Icon, IconName } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { Book } from '../data/sampleBooks';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { todayISO } from '../flashcards/scheduler';
import { BookSource, openBookSource } from '../library/fileStore';
import { loadLocations, saveLocations, SavedLocations } from '../library/locationsStore';
import { useReduceMotion } from '../ui/useReduceMotion';
import { useLibrary } from '../library/LibraryProvider';
import { RootStackParamList } from '../navigation/types';
import { EpubView, EpubViewHandle } from '../reader/EpubView';
import { useReaderSettings } from '../reader/ReaderSettingsProvider';
import { SettingsSheet } from '../reader/SettingsSheet';
import { publishSearch, registerSearcher } from '../reader/searchBridge';
import { getToc, setToc } from '../reader/tocStore';
import { toEpubSettings } from '../reader/toEpubSettings';
import { TranslationSheet } from '../reader/TranslationSheet';
import { useWordTranslation } from '../reader/useWordTranslation';
import { LoadingPanel } from '../components/LoadingPanel';
import { fonts, useTheme } from '../theme';
import { haptics } from '../ui/haptics';
import { readingThemes, resolveReadingTheme } from '../reader/readerSettings';

type Props = NativeStackScreenProps<RootStackParamList, 'Reader'> & { book: Book };

function ToolButton({ icon, label, onPress }: { icon: IconName | 'Aa'; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 72, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      {icon === 'Aa' ? <AppText style={{ fontFamily: fonts.serifBold, fontSize: 20, color: colors.primaryText }}>Aa</AppText> : <Icon name={icon} color={colors.primaryText} />}
      <AppText variant="caption" color="muted" style={{ fontSize: 11, fontFamily: fonts.sansMedium }}>
        {label}
      </AppText>
    </Pressable>
  );
}

type Location = { cfi: string; percentage: number | null; chapter: string; page?: number | null; pages?: number | null; place?: number | null; places?: number | null };

/** Reads a real EPUB (epub.js in a WebView). Tap a word to translate it. */
export function EpubReaderScreen({ route, navigation, book }: Props) {
  const { colors, scheme } = useTheme();
  const realInsets = useSafeAreaInsets();
  // Hiding the status bar can make the phone report a smaller top inset. Keep the largest one seen,
  // so the text does not jump every time the controls appear or disappear.
  const biggest = useRef({ top: 0, bottom: 0 });
  biggest.current = { top: Math.max(biggest.current.top, realInsets.top), bottom: Math.max(biggest.current.bottom, realInsets.bottom) };
  const insets = { ...realInsets, ...biggest.current };
  const { dispatch: libraryDispatch } = useLibrary();
  const { settings, patch } = useReaderSettings();
  const { addCard, hasWord } = useFlashcards();
  const { state: ann, dispatch: annDispatch } = useAnnotations();
  const tr = useWordTranslation();
  const epub = useRef<EpubViewHandle>(null);
  const startCfi = useRef(book.lastCfi); // only used when the book first opens

  const [source, setSource] = useState<BookSource | null>(null);
  const [savedLocations, setSavedLocations] = useState<SavedLocations | undefined>();
  const reduceMotion = useReduceMotion();
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [loc, setLoc] = useState<Location | null>(null);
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
    () => toEpubSettings(settings, { top: insets.top + 16, bottom: insets.bottom + 16 }, scheme, reduceMotion),
    [settings, insets.top, insets.bottom, scheme, reduceMotion],
  );
  const page = readingThemes[resolveReadingTheme(settings.theme, scheme)];

  const [selected, setSelected] = useState<{ text: string; cfi: string } | null>(null);
  useEffect(() => {
    if (ready) epub.current?.showHighlights(ann.highlights.filter((h) => h.bookId === book.id).map((h) => ({ cfi: h.locationKey, color: h.color })));
  }, [ready, ann.highlights, book.id]);
  const [note, setNote] = useState('');
  const endSelection = () => {
    setSelected(null);
    setNote('');
    epub.current?.clearSelection();
  };
  const highlight = (color: string) => {
    if (!selected) return;
    annDispatch({ type: 'saveHighlight', highlight: { bookId: book.id, locationKey: selected.cfi, text: selected.text, color, note: note.trim() || undefined, label: loc?.chapter || 'Highlight', createdAt: todayISO() } });
    endSelection();
  };

  // The server translates a word or a short phrase (up to six words).
  const oneWord = selected && /^[A-Za-z][A-Za-z'’-]*( [A-Za-z][A-Za-z'’-]*){0,5}$/.test(selected.text.trim().replace(/\s+/g, ' ')) && selected.text.length <= 80 ? selected.text.trim().replace(/\s+/g, ' ') : null;
  const translateSelected = () => {
    if (!selected || !oneWord) return;
    setSentence(undefined);
    tr.open(oneWord, selected.cfi);
    endSelection();
  };

  // The orientation setting applies while reading; leaving the reader goes back to portrait.
  useEffect(() => {
    const { OrientationLock: lock } = ScreenOrientation;
    const wanted = { auto: lock.DEFAULT, portrait: lock.PORTRAIT_UP, landscape: lock.LANDSCAPE }[settings.orientation];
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
    (info: Location & { atStart: boolean; atEnd: boolean }) => {
      setLoc({ cfi: info.cfi, percentage: info.percentage, chapter: info.chapter, page: info.page, pages: info.pages, place: info.place, places: info.places });
      if (info.percentage !== null) libraryDispatch({ type: 'setProgress', id: book.id, progress: info.percentage, cfi: info.cfi, today: todayISO() });
    },
    [book.id, libraryDispatch],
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
      if (selected) {
        endSelection();
        return true;
      }
      if (anyOverlay) {
        closeAll();
        return true;
      }
      if (controls) {
        setControls(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, anyOverlay, controls, closeAll]);

  const progress = loc?.percentage ?? book.progress;
  const bookmarked = !!loc && ann.bookmarks.some((b) => b.bookId === book.id && b.locationKey === loc.cfi);
  const toggleBookmark = () => {
    if (!loc) return;
    annDispatch({
      type: 'toggleBookmark',
      bookmark: { bookId: book.id, locationKey: loc.cfi, label: loc.chapter || 'Bookmark', excerpt: `${Math.round(progress * 100)}% through the book`, createdAt: todayISO() },
    });
  };

  const saved = tr.state.status === 'ok' && hasWord(tr.state.data.word);
  const onSaveCard = () => {
    if (tr.state.status !== 'ok') return;
    const d = tr.state.data;
    haptics.success();
    addCard({ word: d.word, translation: d.translation, meaning: d.meaning, book: book.title, sentence });
  };

  const tocIndex = (getToc(book.id) ?? []).findIndex((t) => t.label.trim() === (loc?.chapter ?? '').trim());

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
        <AppText style={{ textAlign: 'center' }}>{error}</AppText>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="label">Back to library</AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: page.bg }}>
      {/* Immersive reading: the status bar hides with the controls. */}
      <StatusBar hidden={!controls && !anyOverlay} animated />
      {source ? (
        <EpubView
          key={settings.pageTurn}
          ref={epub}
          base64={source.kind === 'base64' ? source.data : undefined}
          lazy={source.kind === 'lazy' ? source : undefined}
          savedLocations={savedLocations}
          onLocationsReady={(v) => saveLocations(book.id, v)}
          initialCfi={startCfi.current}
          settings={epubSettings}
          onLoaded={(info) => {
            setToc(book.id, info.toc);
            setReady(true);
          }}
          onRelocated={onRelocated}
          onSearchResults={({ id, results }) => publishSearch(book.id, { type: 'results', id, results })}
          onSearchDone={({ id, total }) => publishSearch(book.id, { type: 'done', id, total })}
          onWord={({ word, cfi, sentence: s }) => {
            setControls(false);
            setSettingsOpen(false);
            setSentence(s);
            tr.open(word, cfi, s);
          }}
          onForeignWord={(w) => {
            setControls(false);
            setSettingsOpen(false);
            tr.showForeign(w);
          }}
          onSelected={(s) => {
            setControls(false);
            setNote('');
            setSelected(s);
          }}
          onTap={(zone) => {
            setSelected(null);
            if (zone === 'center') {
              if (anyOverlay) closeAll();
              else setControls((c) => !c);
            } else {
              closeAll(); // the side taps already turned the page
            }
          }}
          onError={() => setError('This book could not be opened. The file may be damaged or protected.')}
        />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <LoadingPanel message="Opening your book…" onCancel={() => navigation.goBack()} />
        </View>
      )}

      {/* The page engine needs a moment after the file is read; show progress instead of a blank page. */}
      {source && !ready && (
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: page.bg, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <LoadingPanel message="Preparing your pages…" onCancel={() => navigation.goBack()} />
        </View>
      )}

      {/* Brightness dimmer */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#000', opacity: (1 - settings.brightness) * 0.6 }} />

      {controls && !anyOverlay && (
        <>
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top + 8, paddingBottom: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, shadowColor: '#2A1630', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to library" onPress={() => navigation.goBack()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="back" color={colors.text} />
            </Pressable>
            <AppText variant="heading" numberOfLines={1} style={{ fontSize: 16, flex: 1, textAlign: 'center' }}>
              {book.title}
            </AppText>
            <Pressable accessibilityRole="button" accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Add bookmark'} onPress={toggleBookmark} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="bookmark" color={bookmarked ? colors.accent : colors.text} />
            </Pressable>
          </View>

          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: 16, paddingBottom: insets.bottom + 12, gap: 10, backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, shadowColor: '#2A1630', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: -6 }, elevation: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <AppText variant="caption" color="muted" numberOfLines={1} style={{ flex: 1 }}>
                {loc?.chapter || book.author}
              </AppText>
              <AppText variant="caption" color="muted">
                {loc?.place != null && loc.places
                  ? `${loc.place + 1} / ${loc.places}`
                  : loc?.pages && loc.pages > 1 && settings.pageTurn === 'pages'
                    ? `Page ${loc.page} of ${loc.pages} in this chapter`
                    : ''}
                {(loc?.place != null && loc.places) || (loc?.pages && loc.pages > 1 && settings.pageTurn === 'pages') ? ' · ' : ''}
                {Math.round(progress * 100)}% read
              </AppText>
            </View>
            <ProgressBar value={progress} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingTop: 4 }}>
              <ToolButton icon="list" label="Contents" onPress={() => navigation.navigate('Contents', { bookId: book.id, current: tocIndex })} />
              <ToolButton icon="search" label="Search" onPress={() => navigation.navigate('SearchInBook', { bookId: book.id })} />
              <ToolButton icon="note" label="Notes" onPress={() => navigation.navigate('Notes', { bookId: book.id })} />
              <ToolButton icon="Aa" label="Settings" onPress={() => { setControls(false); setSettingsOpen(true); }} />
            </View>
          </View>
        </>
      )}

      {selected && (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 16, padding: 8, borderRadius: 16, backgroundColor: colors.surface, elevation: 8 }}>
          <TextInput accessibilityLabel="Note" placeholder="Add a note, then pick a colour" placeholderTextColor={colors.muted} value={note} onChangeText={setNote} maxLength={4000} multiline style={{ minHeight: 44, maxHeight: 100, color: colors.text, paddingHorizontal: 8 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {[
              ...(oneWord ? [{ label: 'Translate', run: translateSelected }] : []),
              { label: 'Copy', run: () => { Clipboard.setStringAsync(selected.text).catch(() => undefined); endSelection(); } },
              { label: 'Share', run: () => { Share.share({ message: selected.text }).catch(() => undefined); } },
              { label: 'Cancel', run: endSelection },
            ].map((a) => (
              <Pressable key={a.label} accessibilityRole="button" onPress={a.run} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
                <AppText variant="label">{a.label}</AppText>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          {highlightColors.map((c, i) => (
            <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Highlight colour ${i + 1}`} onPress={() => highlight(c)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c }} />
            </Pressable>
          ))}
          </View>
        </View>
      )}

      {anyOverlay && <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={closeAll} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />}
      {settingsOpen && (
        <SettingsSheet
          settings={settings}
          onChange={patch}
          onOpenFonts={() => {
            setSettingsOpen(false);
            navigation.navigate('FontPicker');
          }}
        />
      )}
      {tr.isOpen && <TranslationSheet state={tr.state} saved={saved} onSave={onSaveCard} onRetry={tr.retry} onClose={closeAll} />}
    </View>
  );
}
