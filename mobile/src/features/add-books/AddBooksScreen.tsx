import { Directory, File } from 'expo-file-system';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { DEFAULT_FILTERS, extensionOf, FileType } from '../../interactors/import/fileTypes';
import { collectFiles, Entry, importBooks, percent, summaryMessage } from '../../interactors/import/importBooks';
import { allSelected, toggleFile, toggleGroup } from '../../interactors/import/selection';
import { makePorts, toEntry } from './ports';
import { loadTabs, saveTabs, TABS } from './tabs';
import { useLibrary } from '../../library/LibraryProvider';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openAccessSettings, storageRoots } from './phoneScan';

const READABLE = new Set(['epub', 'txt', 'htm', 'html', 'fb2', 'docx']);
const FILTERS: FileType[] = ['epub', 'fb2', 'docx', 'txt', 'htm', 'html', 'zip'];

/** File manager: find books in folders and add them to the library. */
export function AddBooksScreen() {
  const { books, dispatch } = useLibrary();
  const ports = makePorts(books, (book) => dispatch({ type: 'add', book }));
  const [stack, setStack] = useState<Entry[]>([]); // folders opened, last one is on screen
  const [items, setItems] = useState<Entry[]>([]);
  const [filters, setFilters] = useState(new Set<string>(DEFAULT_FILTERS.filter((t) => FILTERS.includes(t))));
  const [selected, setSelected] = useState(new Set<string>());
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState('');
  const folder = stack[stack.length - 1];

  const [tabs, setTabs] = useState<Record<string, Entry>>({});
  useEffect(() => { loadTabs().then(setTabs); }, []);

  useEffect(() => {
    let live = true;
    setSelected(new Set());
    if (!folder) return setItems([]);
    const q = query.trim().toLowerCase();
    // Searching looks through every sub-folder of the one on screen.
    const load = q
      ? collectFiles([folder], filters, ports.list).then((f) => f.filter((e) => e.name.toLowerCase().includes(q)))
      : ports.list(folder.uri).then((f) => f.filter((e) => e.isDirectory || filters.has(extensionOf(e.name))));
    load.then((f) => live && setItems(f)).catch(() => live && setMessage('That folder can’t be opened.'));
    return () => { live = false; };
  }, [folder, filters, query]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!stack.length) return false;
      setStack((s) => s.slice(0, -1));
      return true;
    });
    return () => sub.remove();
  }, [stack.length]);

  async function add(picked: Entry[]) {
    if (busy || !picked.length) return;
    setMessage('');
    setBusy({ done: 0, total: 0 });
    try {
      const result = await importBooks(picked, filters, READABLE, ports, (done, total) => setBusy({ done, total }));
      setMessage(summaryMessage(result));
      setSelected(new Set());
    } catch {
      setMessage('Import failed.');
    } finally {
      setBusy(null);
    }
  }

  // The system picker grants access to one folder, so no storage permission is needed.
  const pickFolder = async (then: (e: Entry) => void) => {
    try { then(toEntry(await Directory.pickDirectoryAsync())); } catch { /* cancelled */ }
  };
  const pickFiles = async () => {
    const res = await File.pickFileAsync({ multipleFiles: true });
    if (!res.canceled) await add(res.result.map(toEntry));
  };

  // First tap asks which folder the tab means; after that it opens straight away.
  const openTab = (name: string) => {
    setQuery('');
    if (tabs[name]) return setStack([tabs[name]]);
    pickFolder((f) => {
      const next = { ...tabs, [name]: f };
      setTabs(next);
      saveTabs(next);
      setStack([f]);
    });
  };

  const button = (label: string, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" onPress={onPress} disabled={!!busy} style={{ padding: 10 }}>
      <Text style={{ fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
  const row = { flexDirection: 'row', flexWrap: 'wrap' } as const;
  const paths = items.filter((e) => !e.isDirectory).map((e) => e.uri);

  return (
    <SafeAreaView style={{ flex: 1, padding: 16, backgroundColor: '#fff' }}>
      <View style={row}>
        {button('Allow file access', () => { openAccessSettings().catch(() => setMessage('Open Settings and allow “All files access” for Gist.')); })}
        {button('Scan phone', () => Alert.alert('Search this phone for books?', 'All folders will be checked.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Search', onPress: async () => add(await storageRoots(ports.list)) }]))}
        {button('Scan a folder', () => pickFolder((f) => add([f])))}
        {button('Browse', () => pickFolder((f) => setStack([f])))}
        {button('Pick files', pickFiles)}
        {folder && button('Up', () => setStack(stack.slice(0, -1)))}
      </View>
      <View style={row}>
        {button('Library', () => setStack([]))}
        {TABS.map((n) => button(n, () => openTab(n)))}
      </View>
      <View style={row}>
        {FILTERS.map((t) => button(`${filters.has(t) ? '☑' : '☐'} ${t}`, () => setFilters(toggleFile(filters, t))))}
      </View>
      {busy && (
        <View>
          <ActivityIndicator />
          <Text>{busy.total ? `${busy.done} of ${busy.total} files (${percent(busy.done, busy.total)}%)` : 'Searching for files…'}</Text>
        </View>
      )}
      {!!message && <Text style={{ paddingVertical: 8 }}>{message}</Text>}
      {folder ? (
        <>
          <TextInput value={query} onChangeText={setQuery} placeholder={`Search in ${folder.name}`} />
          {button(`${allSelected(selected, paths) ? '☑' : '☐'} Select all`, () => setSelected(toggleGroup(selected, paths)))}
          <FlatList
            data={items}
            keyExtractor={(e) => e.uri}
            renderItem={({ item }) =>
              button(
                item.isDirectory ? `📁 ${item.name}` : `${selected.has(item.uri) ? '☑' : '☐'} ${item.name}`,
                () => (item.isDirectory ? setStack([...stack, item]) : setSelected(toggleFile(selected, item.uri))),
              )
            }
          />
          {selected.size > 0 && button(`Add ${selected.size}`, () => add(items.filter((e) => selected.has(e.uri))))}
        </>
      ) : (
        <Text style={{ paddingVertical: 12 }}>Choose a folder or files above. Books you add appear in your library.</Text>
      )}
    </SafeAreaView>
  );
}
