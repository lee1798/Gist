import TextRecognition from '@react-native-ml-kit/text-recognition';
import { blocksToParagraphs } from './ocrCore';

/**
 * Reads the printed text in a photo (Google ML Kit, on the device, Latin script) and returns paragraphs.
 * Returns [] when nothing is found. Needs a development build or a release build: Expo Go does not include ML Kit.
 */
export async function recognizeText(imageUri: string): Promise<string[]> {
  const result = await TextRecognition.recognize(imageUri);
  return blocksToParagraphs(result.blocks ?? []);
}
