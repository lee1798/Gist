import { act, renderHook } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import { importEpub, ImportError } from '../library/importBook';
import { deleteBookFiles } from '../library/fileStore';
import { reportError } from '../services/crashReporting';
import { useLibraryPresenter } from './useLibraryPresenter';

// Everything outside the presenter is faked, so this tests only the presenter's own behaviour.
const mockDispatch = jest.fn();
const mockDismissFailure = jest.fn();
const mockSyncNow = jest.fn();
const mockForgetBook = jest.fn();
let mockBooks: object[] = [];
let mockStatus = 'idle';
const mockSetSort = jest.fn();
const mockSetFilter = jest.fn();
const mockReset = jest.fn();
const mockSetShelf = jest.fn();
const mockShelvesDispatch = jest.fn();
let mockShelves: { id: string; name: string; bookIds: string[] }[] = [];
let mockView: { sort: string; filter: string; shelf: string | null } = { sort: 'recent', filter: 'all', shelf: null };

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('../library/importBook', () => {
  class ImportError extends Error {
    code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
    }
  }
  return { ImportError, importEpub: jest.fn() };
});
jest.mock('../library/fileStore', () => ({ fileDeps: { fake: true }, deleteBookFiles: jest.fn() }));
jest.mock('../services/crashReporting', () => ({ reportError: jest.fn() }));
jest.mock('../flashcards/scheduler', () => ({ todayISO: () => '2026-12-15' }));
jest.mock('../library/LibraryProvider', () => ({ useLibrary: () => ({ books: mockBooks, dispatch: mockDispatch }) }));
jest.mock('../state/LibraryViewProvider', () => ({ useLibraryView: () => ({ view: mockView, setSort: mockSetSort, setFilter: mockSetFilter, setShelf: mockSetShelf, reset: mockReset }) }));
jest.mock('../shelves/ShelvesProvider', () => ({ useShelves: () => ({ state: { shelves: mockShelves }, dispatch: mockShelvesDispatch }) }));
jest.mock('../sync/SyncProvider', () => ({ useSync: () => ({ status: mockStatus, dismissFailure: mockDismissFailure, syncNow: mockSyncNow, forgetBook: mockForgetBook }) }));

const picker = DocumentPicker.getDocumentAsync as jest.Mock;
const importer = importEpub as jest.Mock;
const nav = { navigate: jest.fn() };
const book = (id: string, o: object = {}) => ({ id, title: `Book ${id}`, author: 'A', progress: 0.2, coverColor: '#000', filePath: `file:///${id}.epub`, ...o });
const file = { uri: 'file:///cache/new.epub', name: 'new.epub' };

const setup = async () => renderHook(() => useLibraryPresenter(nav as never));
const pickFile = () => picker.mockResolvedValue({ canceled: false, assets: [file] });

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  mockBooks = [];
  mockStatus = 'idle';
  mockView = { sort: 'recent', filter: 'all', shelf: null };
  mockShelves = [];
});
afterEach(() => jest.useRealTimers());

describe('importing a book', () => {
  it('adds the book and says so', async () => {
    pickFile();
    importer.mockResolvedValue({ status: 'added', book: book('n', { title: 'Tea' }) });
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'add', book: expect.objectContaining({ id: 'n' }) });
    expect(result.current.notice).toBe('Added “Tea”');
    expect(result.current.importing).toBe(false);
  });

  it('closes the add sheet as soon as the picker opens', async () => {
    picker.mockResolvedValue({ canceled: true, assets: null });
    const { result } = await setup();
    await act(async () => { result.current.openAddSheet(); });
    expect(result.current.addOpen).toBe(true);
    await act(async () => { await result.current.importFromSheet(); });
    expect(result.current.addOpen).toBe(false);
  });

  it('does nothing when the person closes the picker', async () => {
    picker.mockResolvedValue({ canceled: true, assets: null });
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(importer).not.toHaveBeenCalled();
    expect(result.current.notice).toBeNull();
    expect(result.current.importing).toBe(false);
  });

  it('only counts books with a file on this phone as already imported', async () => {
    pickFile();
    mockBooks = [book('a'), book('b', { filePath: undefined, fileHash: 'h' })];
    importer.mockResolvedValue({ status: 'added', book: book('n') });
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(importer).toHaveBeenCalledWith(file, [expect.objectContaining({ id: 'a' })], { fake: true }, expect.objectContaining({ expectId: undefined }));
  });

  it('says "already in your library" for a duplicate and adds nothing', async () => {
    pickFile();
    importer.mockResolvedValue({ status: 'duplicate', book: book('a') });
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(mockDispatch).not.toHaveBeenCalled();
    expect(result.current.notice).toBe('That book is already in your library.');
  });

  it('shows the book step as the import moves along', async () => {
    pickFile();
    let release!: () => void;
    importer.mockImplementation((_f, _e, _d, opts) => {
      opts.onStep(3);
      return new Promise((resolve) => { release = () => resolve({ status: 'added', book: book('n') }); });
    });
    const { result } = await setup();
    let done!: Promise<void>;
    await act(async () => { done = result.current.importFromSheet(); });
    expect(result.current.importing).toBe(true);
    expect(result.current.importStep).toBe(3);
    await act(async () => { release(); await done; });
    expect(result.current.importing).toBe(false);
  });

  it('lets the person cancel an import in progress', async () => {
    pickFile();
    let cancelled = () => false;
    importer.mockImplementation((_f, _e, _d, opts) => {
      cancelled = opts.isCancelled;
      return Promise.resolve({ status: 'added', book: book('n') });
    });
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(cancelled()).toBe(false);
    pickFile();
    await act(async () => {
      result.current.cancelImport();
      await result.current.importFromSheet(); // starting again clears an old cancel
    });
    expect(cancelled()).toBe(false);
  });

  it('reports a cancel to the importer while it runs', async () => {
    pickFile();
    let isCancelled!: () => boolean;
    let release!: () => void;
    importer.mockImplementation((_f, _e, _d, opts) => {
      isCancelled = opts.isCancelled;
      return new Promise((_, reject) => { release = () => reject(new ImportError('cancelled' as never)); });
    });
    const { result } = await setup();
    let done!: Promise<void>;
    await act(async () => { done = result.current.importFromSheet(); });
    await act(async () => { result.current.cancelImport(); });
    expect(isCancelled()).toBe(true);
    await act(async () => { release(); await done; });
    expect(result.current.notice).toBe('Cancelled. Nothing was added.');
    expect(reportError).not.toHaveBeenCalled();
  });

  it.each([
    ['not-epub', 'Please choose an EPUB file.'],
    ['wrong-file', 'That is not the same file. Choose the same EPUB you imported on your other phone.'],
    ['unreadable', 'Couldn’t open that file.'],
  ])('tells the person about %s without a crash report', async (code, text) => {
    pickFile();
    importer.mockRejectedValue(new ImportError(code as never));
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(result.current.notice).toBe(text);
    expect(result.current.importing).toBe(false);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('reports an unexpected failure and still tells the person', async () => {
    pickFile();
    const boom = new Error('out of memory');
    importer.mockRejectedValue(boom);
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(reportError).toHaveBeenCalledWith(boom, 'import-book');
    expect(result.current.notice).toBe('Couldn’t open that file.');
  });

  it('treats a picker failure like any other unexpected failure', async () => {
    picker.mockRejectedValue(new Error('no picker'));
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(reportError).toHaveBeenCalled();
    expect(result.current.notice).toBe('Couldn’t open that file.');
  });

  it('clears the message after 3.5 seconds', async () => {
    pickFile();
    importer.mockResolvedValue({ status: 'added', book: book('n', { title: 'Tea' }) });
    const { result } = await setup();
    await act(async () => { await result.current.importFromSheet(); });
    expect(result.current.notice).toBe('Added “Tea”');
    await act(async () => { jest.advanceTimersByTime(3499); });
    expect(result.current.notice).toBe('Added “Tea”');
    await act(async () => { jest.advanceTimersByTime(2); });
    expect(result.current.notice).toBeNull();
  });
});

describe('opening a book', () => {
  it('opens the reader for a book with its file', async () => {
    const { result } = await setup();
    await act(async () => { result.current.openBook(book('a') as never); });
    expect(nav.navigate).toHaveBeenCalledWith('Reader', { bookId: 'a' });
    expect(picker).not.toHaveBeenCalled();
  });

  it('asks for the file when it came from another phone, and requires that same book', async () => {
    picker.mockResolvedValue({ canceled: false, assets: [file] });
    importer.mockResolvedValue({ status: 'added', book: book('a', { title: 'Tea' }) });
    mockBooks = [book('a', { filePath: undefined, fileHash: 'h' })];
    const { result } = await setup();
    await act(async () => { await result.current.openBook(mockBooks[0] as never); });
    expect(nav.navigate).not.toHaveBeenCalled();
    expect(importer).toHaveBeenCalledWith(file, [], { fake: true }, expect.objectContaining({ expectId: 'a' }));
    expect(result.current.notice).toBe('Ready to read “Tea”');
  });
});

describe('the other actions', () => {
  it('removes a book everywhere: library, files and sync', async () => {
    const { result } = await setup();
    const b = book('a');
    await act(async () => { result.current.removeBook(b as never); });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'remove', id: 'a' });
    expect(deleteBookFiles).toHaveBeenCalledWith(b);
    expect(mockForgetBook).toHaveBeenCalledWith('a');
    expect(mockShelvesDispatch).toHaveBeenCalledWith({ type: 'removeBook', bookId: 'a' });
  });

  it('marks a book finished with today\'s date', async () => {
    const { result } = await setup();
    await act(async () => { result.current.markFinished(book('a') as never); });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'markFinished', id: 'a', today: '2026-12-15' });
  });

  it('opens and closes the options for a long-pressed book', async () => {
    const { result } = await setup();
    await act(async () => { result.current.showOptions(book('a') as never); });
    expect(result.current.optionsFor).toMatchObject({ id: 'a' });
    await act(async () => { result.current.closeOptions(); });
    expect(result.current.optionsFor).toBeNull();
  });

  it('goes to search and scan', async () => {
    const { result } = await setup();
    result.current.openSearch();
    result.current.openScan();
    await act(async () => { result.current.openAddSheet(); });
    await act(async () => { result.current.scanFromSheet(); });
    expect(nav.navigate.mock.calls).toEqual([['LibrarySearch'], ['Scan'], ['Scan']]);
    expect(result.current.addOpen).toBe(false);
  });
});

describe('sync messages', () => {
  it('shows the offline banner only when offline', async () => {
    mockStatus = 'offline';
    expect((await setup()).result.current.banner).toMatch(/offline/);
    mockStatus = 'idle';
    expect((await setup()).result.current.banner).toBeNull();
  });

  it('shows the failure bar, but not on top of another message, and Retry syncs again', async () => {
    mockStatus = 'failed';
    const { result } = await setup();
    expect(result.current.syncFailureShowing).toBe(true);
    await act(async () => { result.current.retrySync(); });
    expect(mockDismissFailure).toHaveBeenCalled();
    expect(mockSyncNow).toHaveBeenCalled();

    pickFile();
    importer.mockResolvedValue({ status: 'duplicate', book: book('a') });
    await act(async () => { await result.current.importFromSheet(); });
    expect(result.current.syncFailureShowing).toBe(false);
  });
});

describe('sort and filter', () => {
  const b = (id: string, o: object = {}) => ({ id, title: `Book ${id}`, author: `Author ${id}`, progress: 0.3, coverColor: '#000', filePath: `f${id}`, ...o });

  it('shows the books in the chosen view and says how many the library holds', async () => {
    mockBooks = [b('a', { title: 'Zebra', progress: 0 }), b('b', { title: 'Apple', progress: 0.5 }), b('c', { title: 'Mango', progress: 1 })];
    mockView = { sort: 'title', filter: 'all', shelf: null };
    let { result } = await setup();
    expect((result.current.books as { id: string }[]).map((x) => x.id)).toEqual(['b', 'c', 'a']);
    expect(result.current.total).toBe(3);
    mockView = { sort: 'title', filter: 'reading', shelf: null };
    ({ result } = await setup());
    expect((result.current.books as { id: string }[]).map((x) => x.id)).toEqual(['b']);
    expect(result.current.total).toBe(3); // still 3 in the library
    expect(result.current.counts).toEqual({ all: 3, reading: 1, unread: 1, finished: 1 });
  });

  it('chooses a sort and closes the sheet', async () => {
    const { result } = await setup();
    await act(async () => { result.current.openSort(); });
    expect(result.current.sortOpen).toBe(true);
    await act(async () => { result.current.chooseSort('author'); });
    expect(mockSetSort).toHaveBeenCalledWith('author');
    expect(result.current.sortOpen).toBe(false);
    await act(async () => { result.current.openSort(); });
    await act(async () => { result.current.closeSort(); });
    expect(result.current.sortOpen).toBe(false);
  });

  it('passes the filter and reset through to the store', async () => {
    const { result } = await setup();
    result.current.setFilter('finished');
    result.current.resetView();
    expect(mockSetFilter).toHaveBeenCalledWith('finished');
    expect(mockReset).toHaveBeenCalled();
  });
});

describe('shelves', () => {
  const b = (id: string, o: object = {}) => ({ id, title: `Book ${id}`, author: `Author ${id}`, progress: 0.3, coverColor: '#000', filePath: `f${id}`, ...o });
  beforeEach(() => {
    mockBooks = [b('a'), b('b'), b('c', { progress: 0 })];
    mockShelves = [{ id: 's1', name: 'Tamil', bookIds: ['a', 'b', 'gone'] }, { id: 's2', name: 'Empty', bookIds: [] }];
  });
  const ids = (r: { current: { books: unknown } }) => (r.current.books as { id: string }[]).map((x) => x.id).sort();

  it('lists the shelves with counts of books that still exist', async () => {
    const { result } = await setup();
    expect(result.current.shelfOptions).toEqual([{ id: 's1', name: 'Tamil', count: 2 }, { id: 's2', name: 'Empty', count: 0 }]);
    expect(result.current.shelfName).toBeUndefined();
    expect(result.current.total).toBe(3);
  });

  it('shows only the chosen shelf, with status counts for that shelf', async () => {
    mockView = { sort: 'title', filter: 'all', shelf: 's1' };
    const { result } = await setup();
    expect(ids(result)).toEqual(['a', 'b']);
    expect(result.current.shelfName).toBe('Tamil');
    expect(result.current.counts).toEqual({ all: 2, reading: 2, unread: 0, finished: 0 });
    expect(result.current.total).toBe(3);
  });

  it('treats a deleted shelf in the saved view as the whole library', async () => {
    mockView = { sort: 'title', filter: 'all', shelf: 'deleted' };
    const { result } = await setup();
    expect(ids(result)).toEqual(['a', 'b', 'c']);
    expect(result.current.view.shelf).toBeNull();
    expect(result.current.shelfName).toBeUndefined();
  });

  it('chooses a shelf (or all books) and closes the sheet', async () => {
    const { result } = await setup();
    await act(async () => { result.current.openShelfSheet(); });
    expect(result.current.shelfSheetOpen).toBe(true);
    await act(async () => { result.current.chooseShelf('s1'); });
    expect(mockSetShelf).toHaveBeenCalledWith('s1');
    expect(result.current.shelfSheetOpen).toBe(false);
    await act(async () => { result.current.chooseShelf(null); });
    expect(mockSetShelf).toHaveBeenLastCalledWith(null);
  });

  it('opens Manage shelves and closes the sheet', async () => {
    const { result } = await setup();
    await act(async () => { result.current.openShelfSheet(); });
    await act(async () => { result.current.manageShelves(); });
    expect(nav.navigate).toHaveBeenCalledWith('Shelves');
    expect(result.current.shelfSheetOpen).toBe(false);
  });

  it('goes from a book\'s options to its shelves, showing which it is on', async () => {
    const { result } = await setup();
    await act(async () => { result.current.showOptions(b('a') as never); });
    await act(async () => { result.current.shelvesFromOptions(b('a') as never); });
    expect(result.current.optionsFor).toBeNull();
    expect(result.current.shelvesFor).toMatchObject({ id: 'a' });
    expect(result.current.bookShelfChoices).toEqual([{ id: 's1', name: 'Tamil', checked: true }, { id: 's2', name: 'Empty', checked: false }]);
  });

  it('puts the book on or off a shelf', async () => {
    const { result } = await setup();
    await act(async () => { result.current.openBookShelves(b('c') as never); });
    await act(async () => { result.current.toggleBookShelf('s2'); });
    expect(mockShelvesDispatch).toHaveBeenCalledWith({ type: 'toggleBook', shelfId: 's2', bookId: 'c' });
    await act(async () => { result.current.closeBookShelves(); });
    expect(result.current.shelvesFor).toBeNull();
  });

  it('makes a new shelf for the book', async () => {
    const { result } = await setup();
    await act(async () => { result.current.openBookShelves(b('c') as never); });
    let message: string | null = 'unset';
    await act(async () => { message = result.current.createShelfForBook('  To read  '); });
    expect(message).toBeNull();
    const create = mockShelvesDispatch.mock.calls.find((c) => c[0].type === 'create')![0];
    expect(create).toMatchObject({ type: 'create', name: 'To read' });
    expect(mockShelvesDispatch).toHaveBeenCalledWith({ type: 'toggleBook', shelfId: create.id, bookId: 'c' });
  });

  it('refuses a bad or repeated shelf name with a message, and changes nothing', async () => {
    const { result } = await setup();
    await act(async () => { result.current.openBookShelves(b('c') as never); });
    let message: string | null = null;
    await act(async () => { message = result.current.createShelfForBook('tamil'); });
    expect(message).toBe('You already have a shelf with that name.');
    await act(async () => { message = result.current.createShelfForBook('   '); });
    expect(message).toBe('Give the shelf a name.');
    expect(mockShelvesDispatch).not.toHaveBeenCalled();
  });
});
