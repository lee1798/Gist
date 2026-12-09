import React, { useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { RootStackParamList } from '../navigation/types';
import { ReaderText } from '../reader/ReaderText';
import { TranslationSheet } from '../reader/TranslationSheet';
import { useWordTranslation } from '../reader/useWordTranslation';
import { recognizeText } from '../services/ocr';
import { fonts, useTheme } from '../theme';
import { haptics } from '../ui/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Scan'>;
type Phase = 'camera' | 'processing' | 'result' | 'error';

const DARK = '#0F0712';

export function ScanScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [phase, setPhase] = useState<Phase>('camera');
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [torch, setTorch] = useState(false);
  const tr = useWordTranslation();
  const { addCard, hasWord } = useFlashcards();

  if (!permission) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  if (!permission.granted) {
    const blocked = !permission.canAskAgain;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
          <Icon name="camera" size={44} color={colors.primaryText} />
        </View>
        <AppText variant="title" style={{ fontSize: 26, textAlign: 'center' }} accessibilityRole="header">
          Allow camera access
        </AppText>
        <AppText color="muted" style={{ textAlign: 'center', maxWidth: 300 }}>
          {blocked ? 'Camera access is turned off. Turn it on in your phone settings to scan pages.' : 'Gist uses the camera only to read text from a printed page. Photos stay on your phone.'}
        </AppText>
        <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8, alignItems: 'center' }}>
          <Button label={blocked ? 'Open settings' : 'Allow camera'} onPress={() => (blocked ? Linking.openSettings() : requestPermission())} style={{ alignSelf: 'stretch' }} />
          <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText color="primaryText" style={{ fontFamily: fonts.sansMedium, fontSize: 14 }}>
              Not now
            </AppText>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const readImage = async (uri: string) => {
    setPhase('processing');
    try {
      const result = await recognizeText(uri);
      if (!result.length) throw new Error('NO_TEXT');
      setParagraphs(result);
      setPhase('result');
    } catch {
      setPhase('error');
    }
  };

  const capture = async () => {
    if (!camera.current) return;
    try {
      const pic = await camera.current.takePictureAsync({ quality: 0.6 });
      await readImage(pic.uri);
    } catch {
      setPhase('error');
    }
  };

  const pickFromGallery = async () => {
    // The system photo picker needs no storage permission.
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (picked.canceled || !picked.assets?.length) return;
    await readImage(picked.assets[0].uri);
  };

  const retake = () => {
    tr.close();
    setParagraphs([]);
    setPhase('camera');
  };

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

  if (phase === 'error') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: DARK }}>
        {topBar('Scan a page', null, () => navigation.goBack())}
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
            <Button label="Retake photo" onPress={retake} style={{ alignSelf: 'stretch', marginTop: 4 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'result') {
    const words = paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
    const saved = tr.state.status === 'ok' && hasWord(tr.state.data.word);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: DARK }}>
        {topBar(
          'Scanned page',
          <Pressable accessibilityRole="button" accessibilityLabel="Retake" onPress={retake} style={{ height: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: '#8E7A96', alignItems: 'center', justifyContent: 'center' }}>
            <AppText variant="label" style={{ color: '#FFFFFF', fontSize: 14 }}>
              Retake
            </AppText>
          </Pressable>,
          retake,
          'back',
        )}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 260 }}>
          <Pressable accessible={false} onPress={tr.close} style={{ padding: 24, borderRadius: 6, backgroundColor: '#FAF5F8' }}>
            <ReaderText
              paragraphs={paragraphs}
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
            saved={saved}
            onClose={tr.close}
            onRetry={tr.retry}
            onSave={() => {
              if (tr.state.status === 'ok') {
                haptics.success();
                addCard({ word: tr.state.data.word, translation: tr.state.data.translation, meaning: tr.state.data.meaning, book: 'Scanned page' });
              }
            }}
          />
        ) : (
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 24, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
            <AppText variant="caption" color="muted" accessibilityLiveRegion="polite">
              {words} words found. Tap any word to translate.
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
        <Pressable accessibilityRole="button" accessibilityLabel={torch ? 'Turn flash off' : 'Turn flash on'} onPress={() => setTorch((t) => !t)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="label" style={{ color: torch ? '#F9B4CC' : '#FFFFFF', fontSize: 14 }}>
            Flash
          </AppText>
        </Pressable>,
        () => navigation.goBack(),
      )}
      <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 8, gap: 14 }}>
        <View style={{ flex: 1, borderRadius: 16, borderWidth: 2, borderColor: '#FFFFFF', overflow: 'hidden', backgroundColor: '#1D1322' }}>
          <CameraView ref={camera} style={{ flex: 1 }} facing="back" enableTorch={torch} />
        </View>
        <AppText variant="caption" style={{ color: '#E9DDF0', textAlign: 'center' }}>
          {phase === 'processing' ? 'Reading the page…' : 'Fit the page inside the frame'}
        </AppText>
      </View>
      <View style={{ paddingVertical: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose a photo from your gallery"
            disabled={phase === 'processing'}
            onPress={pickFromGallery}
            style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: phase === 'processing' ? 0.5 : 1 }}
          >
            <AppText variant="label" style={{ color: '#FFFFFF', fontSize: 14 }}>
              Gallery
            </AppText>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          accessibilityState={{ disabled: phase === 'processing' }}
          disabled={phase === 'processing'}
          onPress={capture}
          style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', opacity: phase === 'processing' ? 0.5 : 1 }}
        >
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: '#FFFFFF' }} />
        </Pressable>
        <View style={{ flex: 1 }} />
      </View>
    </SafeAreaView>
  );
}
