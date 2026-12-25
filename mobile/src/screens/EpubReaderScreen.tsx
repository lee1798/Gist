import React from 'react';
import { Pressable, Share, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { highlightColors } from '../annotations/reducer';
import { AppText } from '../components/AppText';
import { Icon, IconName } from '../components/Icon';
import { PageStripes } from '../components/PageStripes';
import { ProgressBar } from '../components/ProgressBar';
import { Book } from '../data/sampleBooks';
import { RootStackParamList } from '../navigation/types';
import { useReaderPresenter } from '../presenters/useReaderPresenter';
import { EpubView } from '../reader/EpubView';
import { FinishedPanel, GoToPage, Hint, Snowfall } from '../reader/extras';
import { PageFooter, PageSlider } from '../reader/PageScrubber';
import { SettingsSheet } from '../reader/SettingsSheet';
import { StatusLine } from '../reader/StatusLine';
import { TranslationSheet } from '../reader/TranslationSheet';
import { fonts, useTheme } from '../theme';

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

/** Reads a real EPUB (epub.js in a WebView). Tap a word to translate it. This file only draws; the logic is in useReaderPresenter. */
export function EpubReaderScreen(props: Props) {
  const { colors } = useTheme();
  const p = useReaderPresenter(props);
  const { book, settings, page, insets, selected, note, engine } = p;
  const { source, error, ready, controls, settingsOpen, anyOverlay, bookmarked, progress } = p;
  const tr = p.translation;

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
        <AppText style={{ textAlign: 'center' }}>{error}</AppText>
        <Pressable accessibilityRole="button" onPress={p.goBack} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="label">Back to library</AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: page.bg }}>
      {/* Immersive reading: the status bar hides with the controls. */}
      <StatusBar hidden={ready && !controls && !anyOverlay} animated />
      {source ? (
        <EpubView
          key={settings.pageTurn}
          ref={p.epub}
          base64={source.kind === 'base64' ? source.data : undefined}
          lazy={source.kind === 'lazy' ? source : undefined}
          savedLocations={p.savedLocations}
          onLocationsReady={engine.onLocationsReady}
          initialCfi={p.startCfi}
          settings={{ ...(p.epubSettings), invertTaps: settings.invertTaps, twoColumns: settings.twoColumns, hyphenate: settings.hyphenate, ...(settings.textOnly ? { margin: 4, insetTop: 0, insetBottom: 0 } : {}) }}
          onLoaded={engine.onLoaded}
          onRelocated={engine.onRelocated}
          onSearchResults={engine.onSearchResults}
          onSearchDone={engine.onSearchDone}
          onWord={engine.onWord}
          onForeignWord={engine.onForeignWord}
          onSelected={engine.onSelected}
          onTap={engine.onTap}
          onError={engine.onError}
        />
      ) : (
        <PageStripes background={page.bg} />
      )}

      {/* The page engine needs a moment after the file is read; show progress instead of a blank page. */}
      {source && !ready && (
        <PageStripes background={page.bg} />
      )}

      {/* The clock and battery line shows only while reading, when the bars are hidden. */}
      {settings.statusLine && ready && !controls && !anyOverlay && <StatusLine color={page.text} bottom={Math.max(insets.bottom, 0) + 2} />}

      {/* Brightness dimmer */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#000', opacity: (1 - settings.brightness) * 0.6 }} />

      {ready && !controls && !anyOverlay && p.place != null && !!p.places && (
        <PageFooter place={p.place} places={p.places} progress={progress} color={page.text} bottom={Math.max(insets.bottom, 0) + 2} />
      )}

      {ready && controls && !anyOverlay && (
        <>
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top + 8, paddingBottom: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, shadowColor: '#2A1630', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to library" onPress={p.goBack} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="back" color={colors.text} />
            </Pressable>
            <AppText variant="heading" numberOfLines={1} style={{ fontSize: 16, flex: 1, textAlign: 'center' }}>
              {book.title}
            </AppText>
            <Pressable accessibilityRole="button" accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Add bookmark'} onPress={p.toggleBookmark} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="bookmark" color={bookmarked ? colors.accent : colors.text} />
            </Pressable>
          </View>

          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: 16, paddingBottom: insets.bottom + 12, gap: 10, backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, shadowColor: '#2A1630', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: -6 }, elevation: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <AppText variant="caption" color="muted" numberOfLines={1} style={{ flex: 1 }}>
                {p.chapterLabel}
              </AppText>
              <AppText variant="caption" color="muted">
                {p.positionText}
              </AppText>
            </View>
            {!!p.places && <GoToPage places={p.places} onJump={(n) => p.epub.current?.goToPlace(n)} />}
            {p.place != null && p.places ? (
              <PageSlider place={p.place} places={p.places} color={colors.primaryText} onJump={(n) => p.epub.current?.goToPlace(n)} />
            ) : (
              <ProgressBar value={progress} />
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingTop: 4 }}>
              <ToolButton icon="list" label="Contents" onPress={p.openContents} />
              <ToolButton icon="search" label="Search" onPress={p.openSearch} />
              <ToolButton icon="note" label="Notes" onPress={p.openNotes} />
              <ToolButton icon="Aa" label="Settings" onPress={p.openSettings} />
            </View>
          </View>
        </>
      )}

      {selected && (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 16, padding: 8, borderRadius: 16, backgroundColor: colors.surface, elevation: 8 }}>
          <TextInput accessibilityLabel="Note" placeholder="Add a note, then pick a colour" placeholderTextColor={colors.muted} value={note} onChangeText={p.setNote} maxLength={4000} multiline style={{ minHeight: 44, maxHeight: 100, color: colors.text, paddingHorizontal: 8 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {[
              ...(p.phrase ? [{ label: 'Translate', run: p.translateSelected }] : []),
              { label: 'Copy', run: () => { Clipboard.setStringAsync(selected.text).catch(() => undefined); p.endSelection(); } },
              { label: 'Share', run: () => { Share.share({ message: selected.text }).catch(() => undefined); } },
              { label: 'Cancel', run: p.endSelection },
            ].map((a) => (
              <Pressable key={a.label} accessibilityRole="button" onPress={a.run} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
                <AppText variant="label">{a.label}</AppText>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          {highlightColors.map((c, i) => (
            <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Highlight colour ${i + 1}`} onPress={() => p.highlight(c)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c }} />
            </Pressable>
          ))}
          </View>
        </View>
      )}

      {ready && controls && !anyOverlay && <Snowfall />}
      {ready && !anyOverlay && <FinishedPanel place={p.place} places={p.places} onLibrary={p.goBack} />}
      {ready && !anyOverlay && <Hint id="reader" text="Tap a word to translate it. Tap a blank space to show the menu." />}

      {anyOverlay && <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={p.closeAll} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />}
      {settingsOpen && <SettingsSheet settings={settings} onChange={p.patchSettings} onOpenFonts={p.openFonts} />}
      {tr.isOpen && <TranslationSheet state={tr.state} saved={p.saved} onSave={p.onSaveCard} onRetry={tr.retry} onClose={p.closeAll} />}
    </View>
  );
}
