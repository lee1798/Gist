import { BackHandler } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { defaultSettings } from '../reader/readerSettings';
import { useReaderPresenter } from './useReaderPresenter';

// Everything outside the presenter is faked, so this tests only the presenter's own behaviour.
const mockLibraryDispatch = jest.fn();
const mockAnnDispatch = jest.fn();
const mockAddCard = jest.fn();
let mockHighlights: object[] = [];
let mockBookmarks: object[] = [];
let mockHasWord = false;
const mockTr = { state: { status: 'idle' } as object, isOpen: false, open: jest.fn(), close: jest.fn(), showForeign: jest.fn(), retry: jest.fn(), selectedKey: null };

jest.mock('../library/fileStore', () => ({ openBookSource: jest.fn(() => Promise.resolve({ kind: 'base64', data: 'AAAA' })) }));
jest.mock('../library/locationsStore', () => ({ loadLocations: jest.fn(() => Promise.resolve(undefined)), saveLocations: jest.fn() }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-screen-orientation', () => ({ lockAsync: jest.fn(() => Promise.resolve()), OrientationLock: { DEFAULT: 0, PORTRAIT_UP: 1, LANDSCAPE: 5 } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 10, left: 0, right: 0 }) }));
jest.mock('../theme', () => ({ useTheme: () => ({ scheme: 'light', colors: {} }) }));
jest.mock('../ui/useReduceMotion', () => ({ useReduceMotion: () => false }));
jest.mock('../ui/haptics', () => ({ haptics: { success: jest.fn() } }));
jest.mock('../library/LibraryProvider', () => ({ useLibrary: () => ({ dispatch: mockLibraryDispatch }) }));
jest.mock('../reader/ReaderSettingsProvider', () => ({ useReaderSettings: () => ({ settings: require('../reader/readerSettings').defaultSettings, patch: jest.fn() }) }));
jest.mock('../flashcards/FlashcardsProvider', () => ({ useFlashcards: () => ({ addCard: mockAddCard, hasWord: () => mockHasWord }) }));
jest.mock('../annotations/AnnotationsProvider', () => ({ useAnnotations: () => ({ state: { highlights: mockHighlights, bookmarks: mockBookmarks }, dispatch: mockAnnDispatch }) }));
const mockRecord = jest.fn();
jest.mock('../stats/ReadingStatsProvider', () => ({ useReadingStats: () => ({ record: mockRecord }) }));
jest.mock('../reader/useWordTranslation', () => ({ useWordTranslation: () => mockTr }));

const book = { id: 'b1', title: 'The Quiet Harbour', author: 'N. Perera', progress: 0.1, coverColor: '#000', filePath: 'file:///b1.epub', lastCfi: 'cfi-start' };
const nav = { goBack: jest.fn(), navigate: jest.fn() };
const route = { params: { bookId: 'b1' } };
const info = (o: object = {}) => ({ cfi: 'cfi-1', percentage: 0.25, chapter: 'Chapter 2', atStart: false, atEnd: false, page: 1, pages: 4, place: 10, places: 100, ...o });

let backHandler: (() => boolean) | undefined;

async function setup() {
  const view = await renderHook(() => useReaderPresenter({ route, navigation: nav, book } as never));
  await waitFor(() => expect(view.result.current.source).not.toBeNull());
  const engine = { clearSelection: jest.fn(), showHighlights: jest.fn(), goToPlace: jest.fn(), goTo: jest.fn(), search: jest.fn(), cancelSearch: jest.fn(), next: jest.fn(), prev: jest.fn() };
  view.result.current.epub.current = engine;
  return { ...view, engine };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockHighlights = [];
  mockBookmarks = [];
  mockHasWord = false;
  mockTr.state = { status: 'idle' };
  mockTr.isOpen = false;
  backHandler = undefined;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_: string, h: () => boolean) => {
    backHandler = h;
    return { remove: jest.fn() };
  }) as never);
});

it('opens the book file and starts where the reader stopped', async () => {
  const { result } = await setup();
  expect(result.current.source).toEqual({ kind: 'base64', data: 'AAAA' });
  expect(result.current.startCfi).toBe('cfi-start');
  expect(result.current.ready).toBe(false);
  expect(result.current.controls).toBe(true);
});

it('is ready once the engine has loaded, and remembers the table of contents', async () => {
  const { result } = await setup();
  await act(async () => { result.current.engine.onLoaded({ toc: [{ label: 'Chapter 2', href: 'c2.xhtml' }] }); });
  expect(result.current.ready).toBe(true);
  await act(async () => { result.current.engine.onRelocated(info()); });
  expect(result.current.tocIndex).toBe(0);
});

it('saves progress when the reader moves, but not before the engine knows the percentage', async () => {
  const { result } = await setup();
  await act(async () => { result.current.engine.onRelocated(info({ percentage: null })); });
  expect(mockLibraryDispatch).not.toHaveBeenCalled();
  await act(async () => { result.current.engine.onRelocated(info()); });
  expect(mockLibraryDispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'setProgress', id: 'b1', progress: 0.25, cfi: 'cfi-1' }));
  expect(result.current.progress).toBe(0.25);
  expect(result.current.positionText).toBe('11 / 100 · 25% read');
  expect(result.current.chapterLabel).toBe('Chapter 2');
});

it('draws this book\'s highlights once ready', async () => {
  mockHighlights = [
    { id: '1', bookId: 'b1', locationKey: 'c-a', color: 'red', text: '', label: '', createdAt: '' },
    { id: '2', bookId: 'other', locationKey: 'c-b', color: 'blue', text: '', label: '', createdAt: '' },
  ];
  const { result, engine } = await setup();
  await act(async () => { result.current.engine.onLoaded({ toc: [] }); });
  expect(engine.showHighlights).toHaveBeenCalledWith([{ cfi: 'c-a', color: 'red' }]);
});

it('hides the controls and keeps the selection when text is selected, then saves a highlight with the note', async () => {
  const { result, engine } = await setup();
  await act(async () => { result.current.engine.onRelocated(info()); });
  await act(async () => { result.current.engine.onSelected({ text: 'a lovely line', cfi: 'cfi-sel' }); });
  expect(result.current.controls).toBe(false);
  expect(result.current.selected).toEqual({ text: 'a lovely line', cfi: 'cfi-sel' });
  await act(async () => { result.current.setNote('  remember this  '); });
  await act(async () => { result.current.highlight('#F9B4CC'); });
  expect(mockAnnDispatch).toHaveBeenCalledWith({
    type: 'saveHighlight',
    highlight: expect.objectContaining({ bookId: 'b1', locationKey: 'cfi-sel', text: 'a lovely line', color: '#F9B4CC', note: 'remember this', label: 'Chapter 2' }),
  });
  expect(result.current.selected).toBeNull();
  expect(result.current.note).toBe('');
  expect(engine.clearSelection).toHaveBeenCalled();
});

it('does nothing when asked to highlight with no selection', async () => {
  const { result } = await setup();
  await act(async () => { result.current.highlight('#F9B4CC'); });
  expect(mockAnnDispatch).not.toHaveBeenCalled();
});

it('toggles a bookmark only once there is a location', async () => {
  const { result } = await setup();
  await act(async () => { result.current.toggleBookmark(); });
  expect(mockAnnDispatch).not.toHaveBeenCalled();
  await act(async () => { result.current.engine.onRelocated(info({ percentage: 0.456 })); });
  await act(async () => { result.current.toggleBookmark(); });
  expect(mockAnnDispatch).toHaveBeenCalledWith({ type: 'toggleBookmark', bookmark: expect.objectContaining({ bookId: 'b1', locationKey: 'cfi-1', label: 'Chapter 2', excerpt: '46% through the book' }) });
});

it('knows when the current place is bookmarked', async () => {
  mockBookmarks = [{ id: 'x', bookId: 'b1', locationKey: 'cfi-1', label: '', excerpt: '', createdAt: '' }];
  const { result } = await setup();
  expect(result.current.bookmarked).toBe(false);
  await act(async () => { result.current.engine.onRelocated(info()); });
  expect(result.current.bookmarked).toBe(true);
});

it('Back closes things in order: selection, sheets, controls, then leaves', async () => {
  const { result, engine } = await setup();
  await act(async () => { result.current.engine.onSelected({ text: 'x', cfi: 'c' }); });
  let handled = false;
  await act(async () => { handled = backHandler!(); });
  expect(handled).toBe(true);
  expect(result.current.selected).toBeNull();
  expect(engine.clearSelection).toHaveBeenCalled();

  // controls are hidden after selecting; show them again by a centre tap, then back hides them
  await act(async () => { result.current.engine.onTap('center'); });
  expect(result.current.controls).toBe(true);
  await act(async () => { handled = backHandler!(); });
  expect(handled).toBe(true);
  expect(result.current.controls).toBe(false);

  // nothing left open: the system handles Back and leaves the book
  await act(async () => { handled = backHandler!(); });
  expect(handled).toBe(false);
});

it('Back closes an open sheet before anything else', async () => {
  const { result } = await setup();
  await act(async () => { result.current.openSettings(); });
  expect(result.current.settingsOpen).toBe(true);
  expect(result.current.anyOverlay).toBe(true);
  let handled = false;
  await act(async () => { handled = backHandler!(); });
  expect(handled).toBe(true);
  expect(result.current.settingsOpen).toBe(false);
  expect(mockTr.close).toHaveBeenCalled();
});

it('a centre tap toggles the controls; a side tap closes sheets and clears a selection', async () => {
  const { result } = await setup();
  await act(async () => { result.current.engine.onTap('center'); });
  expect(result.current.controls).toBe(false);
  await act(async () => { result.current.engine.onTap('center'); });
  expect(result.current.controls).toBe(true);

  await act(async () => { result.current.engine.onSelected({ text: 'x', cfi: 'c' }); });
  await act(async () => { result.current.engine.onTap('left'); });
  expect(result.current.selected).toBeNull();
  expect(mockTr.close).toHaveBeenCalled();
});

it('a tapped word opens the translation with its sentence and hides the controls', async () => {
  const { result } = await setup();
  await act(async () => { result.current.openSettings(); });
  await act(async () => { result.current.engine.onWord({ word: 'harbour', cfi: 'cfi-w', sentence: 'The harbour was quiet.' }); });
  expect(mockTr.open).toHaveBeenCalledWith('harbour', 'cfi-w', 'The harbour was quiet.');
  expect(result.current.controls).toBe(false);
  expect(result.current.settingsOpen).toBe(false);
});

it('a word in another script is explained without asking the server', async () => {
  const { result } = await setup();
  await act(async () => { result.current.engine.onForeignWord('தமிழ்'); });
  expect(mockTr.showForeign).toHaveBeenCalledWith('தமிழ்');
  expect(mockTr.open).not.toHaveBeenCalled();
});

it('offers Translate only for a word or short phrase, and sends the cleaned phrase', async () => {
  const { result } = await setup();
  await act(async () => { result.current.engine.onSelected({ text: 'chapter 3', cfi: 'c' }); });
  expect(result.current.phrase).toBeNull();
  await act(async () => { result.current.translateSelected(); });
  expect(mockTr.open).not.toHaveBeenCalled();

  await act(async () => { result.current.engine.onSelected({ text: ' quiet \n harbour ', cfi: 'cfi-p' }); });
  expect(result.current.phrase).toBe('quiet harbour');
  await act(async () => { result.current.translateSelected(); });
  expect(mockTr.open).toHaveBeenCalledWith('quiet harbour', 'cfi-p');
  expect(result.current.selected).toBeNull();
});

it('saves a flashcard from the translation with the book and sentence', async () => {
  mockTr.state = { status: 'ok', data: { word: 'harbour', translation: 'துறைமுகம்', meaning: 'a port' } };
  mockTr.isOpen = true;
  const { result } = await setup();
  await act(async () => { result.current.engine.onWord({ word: 'harbour', cfi: 'c', sentence: 'The harbour was quiet.' }); });
  await act(async () => { result.current.onSaveCard(); });
  expect(mockAddCard).toHaveBeenCalledWith({ word: 'harbour', translation: 'துறைமுகம்', meaning: 'a port', book: 'The Quiet Harbour', sentence: 'The harbour was quiet.' });
});

it('reports a saved word and ignores Save when there is no translation yet', async () => {
  const { result } = await setup();
  await act(async () => { result.current.onSaveCard(); });
  expect(mockAddCard).not.toHaveBeenCalled();
  expect(result.current.saved).toBe(false);
});

it('opens other screens with the right details', async () => {
  const { result } = await setup();
  await act(async () => { result.current.engine.onLoaded({ toc: [{ label: 'Chapter 2', href: 'c2' }] }); });
  await act(async () => { result.current.engine.onRelocated(info()); });
  result.current.openContents();
  expect(nav.navigate).toHaveBeenCalledWith('Contents', { bookId: 'b1', current: 0 });
  result.current.openSearch();
  expect(nav.navigate).toHaveBeenCalledWith('SearchInBook', { bookId: 'b1' });
  result.current.openNotes();
  expect(nav.navigate).toHaveBeenCalledWith('Notes', { bookId: 'b1' });
  await act(async () => { result.current.openSettings(); });
  await act(async () => { result.current.openFonts(); });
  expect(nav.navigate).toHaveBeenCalledWith('FontPicker');
  result.current.goBack();
  expect(nav.goBack).toHaveBeenCalled();
});

it('shows an error and no book when the engine cannot open the file', async () => {
  const { result } = await setup();
  await act(async () => { result.current.engine.onError(); });
  expect(result.current.error).toMatch(/could not be opened/);
});

it('keeps the default reader settings (sanity check for the fake)', () => {
  expect(defaultSettings.pageTurn).toBe('pages');
});

it('records reading time and pages from the moves in the book, when the reader closes', async () => {
  const { result, unmount } = await setup();
  await act(async () => { result.current.engine.onRelocated(info({ place: 10 })); });
  await act(async () => { result.current.engine.onRelocated(info({ place: 11, cfi: 'cfi-2' })); });
  expect(mockRecord).not.toHaveBeenCalled(); // built up in memory, not written on every page turn
  await unmount();
  expect(mockRecord).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), expect.any(Number), 1);
});
