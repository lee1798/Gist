import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { CameraView } from 'expo-camera';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { permissionButtonLabel, permissionMessage } from '../interactors/scan/scan';
import { RootStackParamList } from '../navigation/types';
import { useScanPresenter } from '../presenters/useScanPresenter';
import { ReaderText } from '../reader/ReaderText';
import { TranslationSheet } from '../reader/TranslationSheet';
import { fonts, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Scan'>;

const DARK = '#0F0712';

/** Scan a printed page, read its text, and tap words to translate. This file only draws; the logic is in useScanPresenter. */
export function ScanScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const p = useScanPresenter(navigation);
  const tr = p.translation;

  if (p.view === 'loading') return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  if (p.view === 'ask' || p.view === 'blocked') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
          <Icon name="camera" size={44} color={colors.primaryText} />
        </View>
        <AppText variant="title" style={{ fontSize: 26, textAlign: 'center' }} accessibilityRole="header">
          Allow camera access
        </AppText>
        <AppText color="muted" style={{ textAlign: 'center', maxWidth: 300 }}>
          {permissionMessage(p.view)}
        </AppText>
        <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8, alignItems: 'center' }}>
          <Button label={permissionButtonLabel(p.view)} onPress={p.onPermissionPress} style={{ alignSelf: 'stretch' }} />
          <Pressable accessibilityRole="button" onPress={p.close} style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText color="primaryText" style={{ fontFamily: fonts.sansMedium, fontSize: 14 }}>
              Not now
            </AppText>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const topBar = (title: string, right: React.ReactNode, onLeft: () => void, leftIcon: 'close' | 'back' = 'close') => (
    <View style={{ height: 56, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={leftIcon === 'close' ? 'Close' : 'Back'} onPress={onLeft} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={leftIcon} color="#FFFFFF" />
      </Pressable>
      <AppText variant="label" accessibilityRole="header" style={{ color: '#FFFFFF' }}>
        {title}
      </AppText>
      <View style={{ minWidth: 44, alignItems: 'flex-end', paddingRight: 8 }}>{right}</View>
    </View>
  );

  if (p.phase === 'error') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: DARK }}>
        {topBar('Scan a page', null, p.close)}
        <View style={{ flex: 1, padding: 24, justifyContent: 'center' }}>
          <View style={{ padding: 24, gap: 12, alignItems: 'center', borderRadius: 20, backgroundColor: colors.surface }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.rating.again.bg, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="camera" size={30} color={colors.rating.again.fg} />
            </View>
            <AppText variant="title" style={{ fontSize: 24, textAlign: 'center' }} accessibilityRole="header">
              No text found
            </AppText>
            <AppText color="muted" style={{ textAlign: 'center' }}>
              Try again with these tips:
            </AppText>
            <AppText color="muted" style={{ alignSelf: 'stretch', lineHeight: 24 }}>
              {'• Use bright, even light\n• Hold the phone steady\n• Keep the page flat and fully in view'}
            </AppText>
            <Button label="Retake photo" onPress={p.retake} style={{ alignSelf: 'stretch', marginTop: 4 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (p.phase === 'result') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: DARK }}>
        {topBar(
          'Scanned page',
          <Pressable accessibilityRole="button" accessibilityLabel="Retake" onPress={p.retake} style={{ height: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: '#8E7A96', alignItems: 'center', justifyContent: 'center' }}>
            <AppText variant="label" style={{ color: '#FFFFFF', fontSize: 14 }}>
              Retake
            </AppText>
          </Pressable>,
          p.retake,
          'back',
        )}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 260 }}>
          <Pressable accessible={false} onPress={tr.close} style={{ padding: 24, borderRadius: 6, backgroundColor: '#FAF5F8' }}>
            <ReaderText
              paragraphs={p.paragraphs}
              fontFamily={fonts.serif}
              fontSize={18}
              lineHeight={32}
              color="#2A1630"
              align="left"
              selectedKey={tr.selectedKey}
              highlightBg="#F9B4CC"
              highlightColor="#2A1630"
              onWordPress={tr.open}
            />
          </Pressable>
        </ScrollView>
        {tr.isOpen ? (
          <TranslationSheet
            state={tr.state}
            saved={p.saved}
            onClose={tr.close}
            onRetry={tr.retry}
            onSave={p.saveCard}
          />
        ) : (
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 24, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
            <AppText variant="caption" color="muted" accessibilityLiveRegion="polite">
              {p.wordsFound}
            </AppText>
          </View>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: DARK }}>
      {topBar(
        'Scan a page',
        <Pressable accessibilityRole="button" accessibilityLabel={p.torch ? 'Turn flash off' : 'Turn flash on'} onPress={p.toggleTorch} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="label" style={{ color: p.torch ? '#F9B4CC' : '#FFFFFF', fontSize: 14 }}>
            Flash
          </AppText>
        </Pressable>,
        p.close,
      )}
      <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 8, gap: 14 }}>
        <View style={{ flex: 1, borderRadius: 16, borderWidth: 2, borderColor: '#FFFFFF', overflow: 'hidden', backgroundColor: '#1D1322' }}>
          <CameraView ref={p.camera} style={{ flex: 1 }} facing="back" enableTorch={p.torch} />
        </View>
        <AppText variant="caption" style={{ color: '#E9DDF0', textAlign: 'center' }}>
          {p.hint}
        </AppText>
      </View>
      <View style={{ paddingVertical: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose a photo from your gallery"
            disabled={p.processing}
            onPress={p.pickFromGallery}
            style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: p.processing ? 0.5 : 1 }}
          >
            <AppText variant="label" style={{ color: '#FFFFFF', fontSize: 14 }}>
              Gallery
            </AppText>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          accessibilityState={{ disabled: p.processing }}
          disabled={p.processing}
          onPress={p.capture}
          style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', opacity: p.processing ? 0.5 : 1 }}
        >
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: '#FFFFFF' }} />
        </Pressable>
        <View style={{ flex: 1 }} />
      </View>
    </SafeAreaView>
  );
}
