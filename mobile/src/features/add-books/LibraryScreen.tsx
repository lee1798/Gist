import { Directory } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, Image, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { Book, editShelf, recentBook, searchBooks, Shelf, Sort, sortBooks, SORTS, splitAuthors } from '../../interactors/library/library';
import { percent } from '../../interactors/import/importBooks';
import { isMissing, loadShelves, refreshFolderShelf, removeBooks, saveShelves, updateBook, updateCovers } from './libraryStore';
import { bookUri, loadBooks } from './ports';
import { File } from 'expo-file-system';
import { SwipeRow } from './SwipeRow';

const Btn = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={{ padding: 8 }}><Text style={{ fontWeight: '600' }}>{label}</Text></Pressable>
);
const Cover = ({ book, width }: { book: Book; width: number }) =>
  book.cover ? (
    <Image source={{ uri: book.cover }} resizeMethod="resize" style={{ width, height: width * 1.5 }} />
  ) : (
    <View style={{ width, height: width * 1.5, backgroundColor: '#5B2A6E', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', textAlign: 'center' }}>{book.sourceName.toLowerCase().endsWith('.pdf') ? 'PDF' : '📖'}</Text>
    </View>
  );
const status = (b: Book) =>
  isMissing(b) ? '⚠ File missing' : b.finishedAt ? `Finished ${b.finishedAt}` : b.openedAt ? `${percent(b.progress ?? 0, 1)}% read` : '';
const row = { flexDirection: 'row', flexWrap: 'wrap' } as const;

export function LibraryScreen({ onOpen }: { onOpen?: (book: Book) => void }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [view, setView] = useState<'books' | 'shelves' | 'finished' | { shelf: string }>('books');
  const [sort, setSort] = useState<Sort>('date ↓');
  const [byName, setByName] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [hidden, setHidden] = useState<string[]>([]); // deleted, still undoable
  const [detail, setDetail] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: '', author: '', shelf: '' });
  const [choosing, setChoosing] = useState<string[] | null>(null);
  const [fullCover, setFullCover] = useState(false);
  const [message, setMessage] = useState('');
  const cancel = useRef(false);
  const [scanning, setScanning] = useState(false);
  const [adding, setAdding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const reload = useCallback(async () => { setBooks(await loadBooks()); setShelves(await loadShelves()); }, []);
  useEffect(() => { reload().then(() => updateCovers(reload)); }, [reload]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (picked.length) { setPicked([]); return true; }
      if (view !== 'books') { setView('books'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [picked.length, view]);

  const shelf = typeof view === 'object' ? shelves.find((s) => s.id === view.shelf) : undefined;
  const alive = books.filter((b) => !hidden.includes(b.file));
  const inView = view === 'finished' ? alive.filter((b) => b.finishedAt) : shelf ? alive.filter((b) => shelf.bookIds.includes(b.file)) : alive;
  const shown = sortBooks(searchBooks(inView, query), sort);
  const recent = view === 'books' && !query ? recentBook(alive) : undefined;
  const current = alive.find((b) => b.file === detail);

  const store = (next: Shelf[]) => { setShelves(next); saveShelves(next); };
  const change = async (file: string, patch: Partial<Book>) => { await updateBook(file, patch); await reload(); };
  const open = (b: Book) => {
    if (isMissing(b)) return setMessage('That file is missing from the phone.');
    change(b.file, { openedAt: Date.now() });
    // PDFs open in the phone's PDF app; everything else goes to Gist's reader.
    if (b.file.endsWith('.pdf')) {
      IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: new File(bookUri(b)).contentUri, type: 'application/pdf', flags: 1 })
        .catch(() => setMessage('No PDF app found on this phone.'));
    } else onOpen?.(b);
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  // Books are hidden at once and only removed after 5 seconds without an undo.
  const remove = (ids: string[]) => {
    const all = [...hidden, ...ids];
    setHidden(all);
    setPicked([]);
    setDetail(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => { await removeBooks(all); await reload(); setHidden([]); }, 5000);
  };
  const undo = () => { clearTimeout(timer.current); setHidden([]); };

  const addShelf = (name: string, folderUri?: string) => {
    const s: Shelf = { id: `${Date.now()}`, name: name.trim() || 'New shelf', bookIds: [], changedAt: Date.now(), folderUri };
    store([...shelves, s]);
    setDraft((d) => ({ ...d, shelf: '' }));
    return s;
  };
  const refresh = async (s: Shelf) => {
    setMessage('Checking folder…');
    cancel.current = false;
    setScanning(true);
    try { await refreshFolderShelf(s, () => cancel.current); setMessage(''); } catch { setMessage('That folder can’t be read. Nothing was removed.'); }
    setScanning(false);
    await reload();
    updateCovers(reload);
  };
  const openShelf = (s: Shelf) => { setView({ shelf: s.id }); setPicked([]); if (s.folderUri) refresh(s); };
  const linkFolder = async () => {
    try {
      const dir = await Directory.pickDirectoryAsync();
      await refresh(addShelf(draft.shelf || dir.name, dir.uri));
    } catch { /* cancelled */ }
  };

  // Saves the cover to the gallery, then opens the share menu.
  const shareCover = async (uri: string) => {
    try {
      if ((await MediaLibrary.requestPermissionsAsync(true)).granted) await MediaLibrary.saveToLibraryAsync(uri);
      else setMessage('Cover not saved: gallery permission was refused.');
      await Sharing.shareAsync(uri);
    } catch { setMessage('Couldn’t share the cover.'); }
  };

  const nameBox = <TextInput value={draft.shelf} onChangeText={(t) => setDraft({ ...draft, shelf: t })} placeholder="Shelf name" />;

  return (
    <View style={{ flex: 1 }}>
      <View style={row}>
        <Btn label="Books" onPress={() => setView('books')} />
        <Btn label="Shelves" onPress={() => { setView('shelves'); setPicked([]); }} />
        <Btn label="Finished" onPress={() => setView('finished')} />
        <Btn label={`Sort: ${sort}`} onPress={() => setSort(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length])} />
      </View>
      {!!message && <Text>{message}</Text>}
      {scanning && <Btn label="Cancel scan" onPress={() => { cancel.current = true; }} />}
      {hidden.length > 0 && <Btn label={`Deleted ${hidden.length}. Undo`} onPress={undo} />}

      {view === 'shelves' ? (
        <>
          {nameBox}
          <View style={row}>
            <Btn label="Create" onPress={() => addShelf(draft.shelf)} />
            <Btn label="Link a folder" onPress={linkFolder} />
            <Btn label={byName ? 'By name' : 'By last change'} onPress={() => setByName(!byName)} />
          </View>
          <FlatList
            data={[...shelves].sort((a, b) => (byName ? a.name.localeCompare(b.name) : b.changedAt - a.changedAt))}
            keyExtractor={(s) => s.id}
            renderItem={({ item }) => <Btn label={`${item.folderUri ? '📁' : '📚'} ${item.name} (${item.bookIds.length})`} onPress={() => openShelf(item)} />}
          />
        </>
      ) : (
        <>
          {shelf && (
            <View>
              <TextInput defaultValue={shelf.name} key={shelf.id} onEndEditing={(e) => store(shelves.map((s) => (s.id === shelf.id ? { ...s, name: e.nativeEvent.text.trim() || 'New shelf', changedAt: Date.now() } : s)))} />
              <View style={row}>
                {shelf.folderUri && <Btn label="Refresh" onPress={() => refresh(shelf)} />}
                {!shelf.folderUri && <Btn label="Add books" onPress={() => setAdding(true)} />}
                <Btn label="Delete shelf" onPress={() => { store(shelves.filter((s) => s.id !== shelf.id)); setView('shelves'); }} />
              </View>
            </View>
          )}
          <TextInput value={query} onChangeText={setQuery} placeholder="Search title or author" />
          {recent && (
            <Pressable onPress={() => open(recent)} style={{ flexDirection: 'row', gap: 12, padding: 8 }}>
              <Cover book={recent} width={90} />
              <Text>Recently read{'\n'}{recent.title}{'\n'}{status(recent)}</Text>
            </Pressable>
          )}
          {picked.length > 0 && (
            <View style={row}>
              <Btn label={`${picked.length} selected ✕`} onPress={() => setPicked([])} />
              <Btn label="All" onPress={() => setPicked(shown.map((b) => b.file))} />
              <Btn label="Shelf" onPress={() => setChoosing(picked)} />
              {shelf && <Btn label="Remove from shelf" onPress={() => { store(editShelf(shelves, shelf.id, picked, false)); setPicked([]); }} />}
              <Btn label="Delete" onPress={() => remove(picked)} />
            </View>
          )}
          <FlatList
            data={shown}
            keyExtractor={(b) => b.file}
            ListEmptyComponent={<Text>No books here.</Text>}
            renderItem={({ item }) => (
              <SwipeRow actions={[
                { label: 'Shelf', onPress: () => setChoosing([item.file]) },
                { label: item.finishedAt ? 'Unfinish' : 'Finish', onPress: () => change(item.file, { finishedAt: item.finishedAt ? undefined : new Date().toISOString().slice(0, 10) }) },
                { label: 'Delete', onPress: () => remove([item.file]) },
              ]}>
              <Pressable onPress={() => (picked.length ? toggle(item.file) : open(item))} onLongPress={() => toggle(item.file)} style={{ flexDirection: 'row', gap: 12, padding: 8 }}>
                {picked.length > 0 && <Text>{picked.includes(item.file) ? '☑' : '☐'}</Text>}
                <Cover book={item} width={48} />
                <View style={{ flex: 1 }}>
                  <Text>{item.title}</Text>
                  <Text>{item.author}</Text>
                  <Text>{status(item)}</Text>
                  {!!item.openedAt && !item.finishedAt && <View style={{ height: 3, width: `${percent(item.progress ?? 0, 1)}%`, backgroundColor: '#5B2A6E' }} />}
                </View>
                <Btn label="⋮" onPress={() => { setDetail(item.file); setDraft({ title: item.title, author: item.author ?? '', shelf: '' }); }} />
              </Pressable>
              </SwipeRow>
            )}
          />
        </>
      )}

      <Modal visible={!!current} onRequestClose={() => setDetail(null)}>
        {current && (
          <View style={{ padding: 20, gap: 8 }}>
            <Pressable onPress={() => setFullCover(!fullCover)}><Cover book={current} width={fullCover ? 300 : 120} /></Pressable>
            <TextInput value={draft.title} onChangeText={(t) => setDraft({ ...draft, title: t })} />
            <TextInput value={draft.author} placeholder="Authors, separated by commas" onChangeText={(t) => setDraft({ ...draft, author: t })} />
            <Text>{current.sourceName} · {Math.ceil(current.size / 1024)} KB · {status(current)}</Text>
            <View style={row}>
              {!!draft.title.trim() && <Btn label="Save" onPress={() => change(current.file, { title: draft.title.trim(), author: splitAuthors(draft.author) })} />}
              <Btn label="Read" onPress={() => { setDetail(null); open(current); }} />
              <Btn label="Add to shelf" onPress={() => { setDetail(null); setChoosing([current.file]); }} />
              <Btn label={current.finishedAt ? 'Not finished' : 'Mark finished'} onPress={() => change(current.file, { finishedAt: current.finishedAt ? undefined : new Date().toISOString().slice(0, 10) })} />
              {current.cover && <Btn label="Share cover" onPress={() => shareCover(current.cover!)} />}
              {!isMissing(current) && <Btn label="Share book" onPress={() => Sharing.shareAsync(bookUri(current)).catch(() => {})} />}
              <Btn label="Delete" onPress={() => remove([current.file])} />
              <Btn label="Close" onPress={() => setDetail(null)} />
            </View>
          </View>
        )}
      </Modal>

      <Modal visible={adding && !!shelf} onRequestClose={() => setAdding(false)}>
        <View style={{ flex: 1, padding: 20 }}>
          <Btn label="Done" onPress={() => setAdding(false)} />
          <FlatList
            data={sortBooks(alive, 'title ↑')}
            keyExtractor={(b) => b.file}
            renderItem={({ item }) => {
              const on = !!shelf?.bookIds.includes(item.file);
              return <Btn label={`${on ? '☑' : '☐'} ${item.title}`} onPress={() => shelf && store(editShelf(shelves, shelf.id, [item.file], !on))} />;
            }}
          />
        </View>
      </Modal>

      <Modal visible={!!choosing} onRequestClose={() => setChoosing(null)}>
        <View style={{ padding: 20 }}>
          {nameBox}
          <Btn label="Create shelf" onPress={() => addShelf(draft.shelf)} />
          {shelves.filter((s) => !s.folderUri).map((s) => {
            const on = !!choosing?.every((i) => s.bookIds.includes(i));
            return <Btn key={s.id} label={`${on ? '☑' : '☐'} ${s.name}`} onPress={() => store(editShelf(shelves, s.id, choosing ?? [], !on))} />;
          })}
          <Btn label="Done" onPress={() => { setChoosing(null); setPicked([]); }} />
        </View>
      </Modal>
    </View>
  );
}
