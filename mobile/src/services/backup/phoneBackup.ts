import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { BackupError, MAX_BACKUP_CHARS } from '../../interactors/backup/backup';
import type { BackupDeps } from '../../interactors/backup/flows';

/**
 * The real phone parts of backup. Saving goes through the system share sheet (Drive, email, Files),
 * and restoring through the system file picker, so Gist needs no storage permission.
 */
export const phoneBackupDeps: BackupDeps = {
  now: () => new Date(),
  appVersion: Constants.expoConfig?.version,

  async writeTempFile(name, text) {
    const uri = `${FS.cacheDirectory}${name}`;
    await FS.writeAsStringAsync(uri, text);
    return uri;
  },

  async shareFile(uri, name) {
    if (!(await Sharing.isAvailableAsync())) throw new Error('This phone cannot share files from Gist.');
    await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: name, UTI: 'public.json' });
  },

  async pickTextFile() {
    // '*/*' because some Android pickers grey out .json files.
    const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (picked.canceled || !picked.assets?.[0]) return null;
    const asset = picked.assets[0];
    if ((asset.size ?? 0) > MAX_BACKUP_CHARS) throw new BackupError('too-big');
    return FS.readAsStringAsync(asset.uri);
  },
};
