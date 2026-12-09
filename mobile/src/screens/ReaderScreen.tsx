import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { highlightColorMap } from '../annotations/reducer';
import { AppText } from '../components/AppText';
import { Icon, IconName } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { sampleBooks } from '../data/sampleBooks';
import { sampleChapter, sampleToc } from '../data/sampleChapter';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { todayISO } from '../flashcards/scheduler';
import { useLibrary } from '../library/LibraryProvider';
import { RootStackParamList } from '../navigation/types';
import { fontById } from '../reader/fonts';
import { HighlightSheet } from '../reader/HighlightSheet';
import { fontSizeFor, lineHeightFor, marginFor, readingThemes, resolveReadingTheme } from '../reader/readerSettings';
import { useReaderSettings } from '../reader/ReaderSettingsProvider';
import { ReaderText } from '../reader/ReaderText';
import { SelectionToolbar } from '../reader/SelectionToolbar';
import { SettingsSheet } from '../reader/SettingsSheet';
import { TranslationSheet } from '../reader/TranslationSheet';
import { EpubReaderScreen } from './EpubReaderScreen';
import { Button } from '../components/Button';
import { isMissingFile } from '../library/missingFile';
import { useWordTranslation } from '../reader/useWordTranslation';
import { fonts, useTheme } from '../theme';
import { haptics } from '../ui/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Reader'>;

function ToolButton({ icon, label, onPress }: { icon: IconName | 'Aa'; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 80, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      {icon === 'Aa' ? <AppText style={{ fontFamily: fonts.serifBold, fontSize: 20, color: colors.primaryText }}>Aa</AppText> : <Icon name={icon} color={colors.primaryText} />}
      <AppText variant="caption" color="muted" style={{ fontSize: 11, fontFamily: fonts.sansMedium }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const paragraphOf = (key: string) => parseInt(key.split('-')[0], 10) || 0;

/** Sample text reader, used for the built-in sample books that have no EPUB file. */
function SampleReaderScreen({ route, navigation }: Props) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { books } = useLibrary();
  const book = books.find((b) => b.id === route.params.bookId) ?? books[0] ?? sampleBooks[0];
  const { settings, patch } = useReaderSettings();
  const { addCard, hasWord } = useFlashcards();
  const { state: ann, dispatch } = useAnnotations();
  const tr = useWordTranslation();

  const [controls, setControls] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toolbar, setToolbar] = useState<{ word: string; key: string; x: number; y: number } | null>(null);
  const [noteFor, setNoteFor] = useState<{ word: string; key: string } | null>(null);
  const [para, setPara] = useState(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<number[]>([]);

  const page = readingThemes[resolveReadingTheme(settings.theme, scheme)];
  const fontSize = fontSizeFor(settings.size);
  const lineHeight = lineHeightFor(fontSize, settings.spacing);
  const margin = marginFor(settings.margin);
  const topPad = insets.top + 80;
  const chapterIdx = Math.min(para, sampleToc.length - 1);
  const today = todayISO();

  // Jump to a paragraph when asked (from Contents, Search, or Bookmarks and notes).
  const jump = route.params.jumpToParagraph;
  useEffect(() => {
    if (jump === undefined) return;
    setPara(jump);
    const t = setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, (offsets.current[jump] ?? 0) + topPad - 90), animated: false }), 150);
    return () => clearTimeout(t);
  }, [jump, route.params.chapter, topPad]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    let idx = 0;
    offsets.current.forEach((o, i) => {
      if (o + topPad - 120 <= y) idx = i;
    });
    if (idx !== para) setPara(idx);
  };

  const bookmarked = ann.bookmarks.some((b) => b.bookId === book.id && b.locationKey === String(para));
  const toggleBookmark = () =>
    dispatch({
      type: 'toggleBookmark',
      bookmark: { bookId: book.id, locationKey: String(para), label: `Chapter ${chapterIdx + 1}`, excerpt: sampleChapter[para]?.slice(0, 140) ?? '', createdAt: today },
    });

  const closeAll = useCallback(() => {
    tr.close();
    setSettingsOpen(false);
    setToolbar(null);
  }, [tr]);

  const onPageTap = () => {
    if (tr.isOpen || settingsOpen || toolbar) closeAll();
    else setControls((c) => !c);
  };

  const onWordPress = (word: string, key: string) => {
    if (!word) return;
    setToolbar(null);
    setControls(false);
    tr.open(word, key);
  };
  const onWordLongPress = (word: string, key: string, x: number, y: number) => {
    if (!word) return;
    tr.close();
    setControls(false);
    setToolbar({ word, key, x, y });
  };

  const saveHighlight = (key: string, word: string, color: string, note?: string) =>
    dispatch({
      type: 'saveHighlight',
      highlight: { bookId: book.id, locationKey: key, text: sampleChapter[paragraphOf(key)] ?? word, color, note: note || undefined, label: `Chapter ${Math.min(paragraphOf(key), sampleToc.length - 1) + 1}`, createdAt: today },
    });

  const existing = noteFor ? ann.highlights.find((h) => h.bookId === book.id && h.locationKey === noteFor.key) : undefined;
  const saved = tr.state.status === 'ok' && hasWord(tr.state.data.word);

  const onSaveCard = () => {
    if (tr.state.status !== 'ok') return;
    const d = tr.state.data;
    haptics.success();
    addCard({ word: d.word, translation: d.translation, meaning: d.meaning, book: book.title, sentence: tr.selectedKey ? sampleChapter[paragraphOf(tr.selectedKey)] : undefined });
  };

  const anyOverlay = tr.isOpen || settingsOpen;

  return (
    <View style={{ flex: 1, backgroundColor: page.bg }}>
      <ScrollView ref={scroll} scrollEventThrottle={64} onScroll={onScroll} contentContainerStyle={{ paddingTop: topPad, paddingBottom: insets.bottom + 140, paddingHorizontal: margin }}>
        <Pressable accessible={false} onPress={onPageTap}>
          <ReaderText
            paragraphs={sampleChapter}
            fontFamily={fontById(settings.font).family}
            fontSize={fontSize}
            lineHeight={lineHeight}
            color={page.text}
            align={settings.align}
            selectedKey={tr.selectedKey ?? toolbar?.key ?? null}
            highlightBg={colors.highlight}
            highlightColor="#2A1630"
            highlights={highlightColorMap(ann, book.id)}
            onWordPress={onWordPress}
            onWordLongPress={onWordLongPress}
            onParagraphLayout={(i, y) => {
              offsets.current[i] = y;
            }}
          />
        </Pressable>
      </ScrollView>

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
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="caption" color="muted">
                Chapter {chapterIdx + 1}
              </AppText>
              <AppText variant="caption" color="muted">
                {Math.round(book.progress * 100)}% read
              </AppText>
            </View>
            <ProgressBar value={book.progress} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 }}>
              <ToolButton icon="list" label="Contents" onPress={() => navigation.navigate('Contents', { bookId: book.id, current: chapterIdx })} />
              <ToolButton icon="search" label="Search" onPress={() => navigation.navigate('SearchInBook', { bookId: book.id })} />
              <ToolButton icon="note" label="Notes" onPress={() => navigation.navigate('Notes', { bookId: book.id })} />
              <ToolButton icon="Aa" label="Settings" onPress={() => { setControls(false); setSettingsOpen(true); }} />
            </View>
          </View>
        </>
      )}

      {toolbar && (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setToolbar(null)} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
          <SelectionToolbar
            x={toolbar.x}
            y={toolbar.y}
            onTranslate={() => { const t = toolbar; setToolbar(null); tr.open(t.word, t.key); }}
            onCopy={() => { Clipboard.setStringAsync(toolbar.word); setToolbar(null); }}
            onShare={() => { Share.share({ message: toolbar.word }).catch(() => {}); setToolbar(null); }}
            onHighlight={() => { saveHighlight(toolbar.key, toolbar.word, '#F9B4CC'); setToolbar(null); }}
            onNote={() => { setNoteFor({ word: toolbar.word, key: toolbar.key }); setToolbar(null); }}
          />
        </>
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
      {tr.isOpen && <TranslationSheet state={tr.state} saved={saved} onSave={onSaveCard} onRetry={tr.retry} onClose={tr.close} />}

      <HighlightSheet
        visible={!!noteFor}
        text={noteFor?.word ?? ''}
        context={noteFor ? sampleChapter[paragraphOf(noteFor.key)] ?? noteFor.word : ''}
        existing={!!existing}
        initialColor={existing?.color}
        initialNote={existing?.note}
        onClose={() => setNoteFor(null)}
        onSave={(color, note) => {
          if (noteFor) saveHighlight(noteFor.key, noteFor.word, color, note);
          setNoteFor(null);
        }}
        onDelete={() => {
          if (existing) dispatch({ type: 'removeHighlight', id: existing.id });
          setNoteFor(null);
        }}
      />
    </View>
  );
}

/** A book that came from another phone: its file has to be imported here first. */
function MissingFile({ title, onBack }: { title: string; onBack: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
      <AppText variant="heading" style={{ textAlign: 'center' }}>{title}</AppText>
      <AppText color="muted" style={{ textAlign: 'center' }}>
        This book’s file is not on this phone. Go to the Library and tap the book to import the same EPUB. Your place, highlights and notes will be waiting.
      </AppText>
      <Button label="Back to library" onPress={onBack} />
    </View>
  );
}

/** Real EPUB books open in the EPUB reader; sample books keep the sample text. */
export function ReaderScreen(props: Props) {
  const { books } = useLibrary();
  const book = books.find((b) => b.id === props.route.params.bookId);
  if (book && isMissingFile(book)) return <MissingFile title={book.title} onBack={() => props.navigation.goBack()} />;
  if (book?.filePath) return <EpubReaderScreen {...props} book={book} />;
  return <SampleReaderScreen {...props} />;
}
