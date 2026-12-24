import type { CardInput } from '../../flashcards/scheduler';
import type { Translation } from '../../services/translateCore';

/** The book name shown on flashcards made from a scanned page. */
export const SCANNED_BOOK = 'Scanned page';

export type PermissionView = 'loading' | 'ask' | 'blocked' | 'granted';

/**
 * Which camera screen to show. `null` means the phone has not answered yet.
 * "blocked" means the person said no and Android will not ask again, so only the phone's settings can help.
 */
export function permissionView(permission: { granted: boolean; canAskAgain: boolean } | null): PermissionView {
  if (!permission) return 'loading';
  if (permission.granted) return 'granted';
  return permission.canAskAgain ? 'ask' : 'blocked';
}

export const permissionMessage = (view: 'ask' | 'blocked'): string =>
  view === 'blocked' ? 'Camera access is turned off. Turn it on in your phone settings to scan pages.' : 'Gist uses the camera only to read text from a printed page. Photos stay on your phone.';

export const permissionButtonLabel = (view: 'ask' | 'blocked'): string => (view === 'blocked' ? 'Open settings' : 'Allow camera');

/** Text recognition that finds nothing is an error the person can fix by retaking the photo. */
export const hasText = (paragraphs: string[]): boolean => paragraphs.length > 0;

export const wordCount = (paragraphs: string[]): number => paragraphs.join(' ').split(/\s+/).filter(Boolean).length;

/** The uri of the photo chosen from the gallery, or null if the person backed out. */
export function pickedImageUri(picked: { canceled: boolean; assets?: { uri: string }[] | null }): string | null {
  return picked.canceled || !picked.assets?.length ? null : picked.assets[0].uri;
}

export const cameraHint = (processing: boolean): string => (processing ? 'Reading the page…' : 'Fit the page inside the frame');

export const wordsFoundMessage = (count: number): string => `${count} words found. Tap any word to translate.`;

export function scanCard(data: Translation): CardInput {
  return { word: data.word, translation: data.translation, meaning: data.meaning, book: SCANNED_BOOK };
}
