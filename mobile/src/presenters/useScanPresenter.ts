import { useRef, useState } from 'react';
import { Linking } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { cameraHint, hasText, permissionView, pickedImageUri, scanCard, wordCount, wordsFoundMessage } from '../interactors/scan/scan';
import { useWordTranslation } from '../reader/useWordTranslation';
import { recognizeText } from '../services/ocr';
import { haptics } from '../ui/haptics';

export type ScanPhase = 'camera' | 'processing' | 'result' | 'error';

/** Everything the Scan screen knows and does, apart from drawing it. Decisions live in src/interactors/scan. */
export function useScanPresenter(navigation: { goBack: () => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [phase, setPhase] = useState<ScanPhase>('camera');
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [torch, setTorch] = useState(false);
  const tr = useWordTranslation();
  const { addCard, hasWord } = useFlashcards();

  const view = permissionView(permission);

  const readImage = async (uri: string) => {
    setPhase('processing');
    try {
      const result = await recognizeText(uri);
      if (!hasText(result)) throw new Error('NO_TEXT');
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
    const uri = pickedImageUri(picked);
    if (uri) await readImage(uri);
  };

  const retake = () => {
    tr.close();
    setParagraphs([]);
    setPhase('camera');
  };

  return {
    view,
    phase,
    paragraphs,
    torch,
    camera,
    translation: tr,
    saved: tr.state.status === 'ok' && hasWord(tr.state.data.word),
    hint: cameraHint(phase === 'processing'),
    wordsFound: wordsFoundMessage(wordCount(paragraphs)),
    processing: phase === 'processing',
    // what the screen can ask for
    onPermissionPress: () => (view === 'blocked' ? Linking.openSettings() : requestPermission()),
    toggleTorch: () => setTorch((t) => !t),
    capture,
    pickFromGallery,
    retake,
    close: () => navigation.goBack(),
    saveCard: () => {
      if (tr.state.status === 'ok') {
        haptics.success();
        addCard(scanCard(tr.state.data));
      }
    },
  };
}
