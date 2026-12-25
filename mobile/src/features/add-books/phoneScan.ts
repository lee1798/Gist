import Constants from 'expo-constants';
import * as IntentLauncher from 'expo-intent-launcher';
import type { Entry } from '../../interactors/import/importBooks';

/** Android's "All files access" page for this app. The reader switches it on by hand. */
export const openAccessSettings = () =>
  IntentLauncher.startActivityAsync('android.settings.MANAGE_APP_ALL_FILES_ACCESS_PERMISSION', {
    data: `package:${Constants.expoConfig?.android?.package}`,
  });

const folder = (uri: string, name: string): Entry => ({ uri, name, size: 0, isDirectory: true });

/** Internal storage, plus any SD card Android lets us see. Unreadable folders are skipped by the scan. */
export async function storageRoots(list: (uri: string) => Promise<Entry[]>): Promise<Entry[]> {
  const roots = [folder('file:///storage/emulated/0', 'Internal storage')];
  try {
    const mounts = await list('file:///storage');
    roots.push(...mounts.filter((m) => m.isDirectory && !/^(emulated|self)\/?$/.test(m.name)));
  } catch {
    // Many phones do not allow listing /storage; SD card books can still be added from the SD card tab.
  }
  return roots;
}
