import { requireOptionalNativeModule } from 'expo';

type VolumeKeyEvent = { direction: 'next' | 'prev' };
type Native = { setEnabled(enabled: boolean): void; addListener(name: 'onVolumeKey', cb: (e: VolumeKeyEvent) => void): { remove(): void } };

/** The native part exists on Android builds that include it. Everywhere else (tests, the web preview, a build without it) it is null. */
const native = requireOptionalNativeModule<Native>('GistVolumeKeys');

export const volumeKeysAvailable: boolean = native !== null;

/**
 * Starts sending volume-button presses to `onKey` ("next" is volume down, "prev" is volume up) and keeps the phone from
 * changing the volume meanwhile. Returns a function that stops it. Does nothing when the native part is missing.
 */
export function startVolumeKeys(onKey: (direction: 'next' | 'prev') => void): () => void {
  if (!native) return () => undefined;
  const subscription = native.addListener('onVolumeKey', (e) => onKey(e.direction));
  native.setEnabled(true);
  return () => {
    native.setEnabled(false);
    subscription.remove();
  };
}
