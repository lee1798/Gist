import { File, Paths } from 'expo-file-system';
import type { Entry } from '../../interactors/import/importBooks';

// Folders the reader assigned to each tab, kept between launches.
const tabsFile = new File(Paths.document, 'folder-tabs.json');
export const TABS = ['Downloads', 'Documents', 'SD card'] as const;
export async function loadTabs(): Promise<Record<string, Entry>> {
  return tabsFile.exists ? JSON.parse(await tabsFile.text()) : {};
}
export const saveTabs = (tabs: Record<string, Entry>) => tabsFile.write(JSON.stringify(tabs));
