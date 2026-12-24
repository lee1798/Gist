import { act, renderHook } from '@testing-library/react-native';
import { defaultSettings } from '../reader/readerSettings';
import { buildBackup, serializeBackup } from '../interactors/backup/backup';
import { reportError } from '../services/crashReporting';
import { useBackupPresenter } from './useBackupPresenter';

// Everything outside the presenter is faked, so this tests only the presenter's own behaviour.
const mockLibDispatch = jest.fn();
const mockFlashDispatch = jest.fn();
const mockNotesDispatch = jest.fn();
const mockPatch = jest.fn();
const mockReadingDispatch = jest.fn();
const mockShelvesDispatch = jest.fn();
let mockShelves: { id: string; name: string; bookIds: string[] }[] = [];
let mockReadingDays: { day: string; seconds: number; pages: number }[] = [];
let mockBooks: object[] = [];
let mockFlash = { cards: [] as object[], reviewDates: [] as string[] };
let mockNotes = { highlights: [] as object[], bookmarks: [] as object[] };

jest.mock('../library/LibraryProvider', () => ({ useLibrary: () => ({ books: mockBooks, dispatch: mockLibDispatch }) }));
jest.mock('../flashcards/FlashcardsProvider', () => ({ useFlashcards: () => ({ state: mockFlash, dispatch: mockFlashDispatch }) }));
jest.mock('../annotations/AnnotationsProvider', () => ({ useAnnotations: () => ({ state: mockNotes, dispatch: mockNotesDispatch }) }));
jest.mock('../reader/ReaderSettingsProvider', () => ({ useReaderSettings: () => ({ settings: require('../reader/readerSettings').defaultSettings, patch: mockPatch }) }));
jest.mock('../stats/ReadingStatsProvider', () => ({ useReadingStats: () => ({ state: { days: mockReadingDays }, dispatch: mockReadingDispatch }) }));
jest.mock('../shelves/ShelvesProvider', () => ({ useShelves: () => ({ state: { shelves: mockShelves }, dispatch: mockShelvesDispatch }) }));
jest.mock('../services/crashReporting', () => ({ reportError: jest.fn() }));
jest.mock('../services/backup/phoneBackup', () => ({ phoneBackupDeps: {} }));

const NOW = new Date('2026-12-15T10:30:00.000Z');
const book = { id: 'b1', title: 'Tea', author: 'A', progress: 0.5, coverColor: '#000', fileHash: 'h1', filePath: 'file:///b1.epub', lastReadAt: '2026-12-10' };
const card = { id: 'c1', word: 'harbour', translation: 't', meaning: 'm', easeFactor: 2.5, intervalDays: 1, repetitions: 1, dueDate: '2026-12-16', createdAt: '2026-12-01', updatedAt: '2026-12-01' };
const nav = { goBack: jest.fn() };

const deps = () => ({
  now: () => NOW,
  appVersion: '1.0.0',
  writeTempFile: jest.fn(async (name: string) => `file:///cache/${name}`),
  shareFile: jest.fn(async () => undefined),
  pickTextFile: jest.fn(async () => null as string | null),
});
const setup = async (d = deps()) => ({ d, ...(await renderHook(() => useBackupPresenter(nav, d))) });

const aBackupFile = (o: object = {}, readingDays?: { day: string; seconds: number; pages: number }[], shelves?: { id: string; name: string; bookIds: string[] }[]) =>
  serializeBackup(buildBackup({ books: [{ ...book, id: 'b9', fileHash: 'h9', title: 'Rain', filePath: undefined }, book] as never, flash: { cards: [card], reviewDates: ['2026-12-01'] } as never, annotations: { highlights: [], bookmarks: [] }, settings: { ...defaultSettings, theme: 'sepia' }, ...o }, { now: NOW, readingDays, shelves }));

beforeEach(() => {
  jest.clearAllMocks();
  mockBooks = [book];
  mockFlash = { cards: [card], reviewDates: ['2026-12-01'] };
  mockNotes = { highlights: [], bookmarks: [] };
  mockReadingDays = [];
  mockShelves = [];
});

describe('backing up', () => {
  it('writes and shares the file and says what was saved', async () => {
    const { result, d } = await setup();
    await act(async () => { await result.current.saveBackup(); });
    expect(d.writeTempFile).toHaveBeenCalledWith('gist-backup-2026-12-15.json', expect.stringContaining('"kind": "gist-backup"'));
    expect(d.shareFile).toHaveBeenCalled();
    expect(result.current.message).toEqual({ kind: 'ok', text: expect.stringContaining('1 books, 1 words, 0 highlights') });
    expect(result.current.busy).toBeNull();
  });

  it('shows "Preparing" while it works', async () => {
    const { result, d } = await setup();
    let release!: () => void;
    d.shareFile.mockImplementation(() => new Promise<undefined>((r) => { release = () => r(undefined); }));
    let done!: Promise<void>;
    await act(async () => { done = result.current.saveBackup(); });
    expect(result.current.busy).toBe('saving');
    await act(async () => { release(); await done; });
    expect(result.current.busy).toBeNull();
  });

  it('says so when there is nothing to back up', async () => {
    mockBooks = [];
    mockFlash = { cards: [], reviewDates: [] };
    const { result, d } = await setup();
    await act(async () => { await result.current.saveBackup(); });
    expect(d.writeTempFile).not.toHaveBeenCalled();
    expect(result.current.message).toEqual({ kind: 'error', text: 'There is nothing to back up yet.' });
  });

  it('tells the person and reports an unexpected failure', async () => {
    const { result, d } = await setup();
    const boom = new Error('disk full');
    d.writeTempFile.mockRejectedValue(boom);
    await act(async () => { await result.current.saveBackup(); });
    expect(reportError).toHaveBeenCalledWith(boom, 'backup-export');
    expect(result.current.message).toEqual({ kind: 'error', text: 'Couldn’t save the backup. Try again.' });
    expect(result.current.busy).toBeNull();
  });
});

describe('choosing a file to restore', () => {
  it('shows what is in the file before anything changes', async () => {
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue(aBackupFile());
    await act(async () => { await result.current.chooseFile(); });
    expect(result.current.pendingDescription).toBe('Backup from 2026-12-15: 2 books, 1 word, 0 highlights, 0 bookmarks.');
    expect(mockLibDispatch).not.toHaveBeenCalled();
  });

  it('does nothing when the picker is closed', async () => {
    const { result } = await setup();
    await act(async () => { await result.current.chooseFile(); });
    expect(result.current.pendingDescription).toBeNull();
    expect(result.current.message).toBeNull();
    expect(result.current.busy).toBeNull();
  });

  it('refuses a file that is not a Gist backup, without a crash report', async () => {
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue('{"hello":1}');
    await act(async () => { await result.current.chooseFile(); });
    expect(result.current.message).toEqual({ kind: 'error', text: 'That is not a Gist backup file.' });
    expect(result.current.pendingDescription).toBeNull();
    expect(reportError).not.toHaveBeenCalled();
  });

  it('reports an unexpected failure while reading', async () => {
    const { result, d } = await setup();
    d.pickTextFile.mockRejectedValue(new Error('picker crashed'));
    await act(async () => { await result.current.chooseFile(); });
    expect(reportError).toHaveBeenCalledWith(expect.any(Error), 'backup-read');
    expect(result.current.message?.kind).toBe('error');
  });

  it('can be cancelled before restoring', async () => {
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue(aBackupFile());
    await act(async () => { await result.current.chooseFile(); });
    await act(async () => { result.current.cancelRestore(); });
    expect(result.current.pendingDescription).toBeNull();
    await act(async () => { result.current.confirmRestore(); });
    expect(mockLibDispatch).not.toHaveBeenCalled();
  });
});

describe('restoring', () => {
  it('adds the backup to the app\'s data and settings, and explains what happened', async () => {
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue(aBackupFile());
    await act(async () => { await result.current.chooseFile(); });
    await act(async () => { result.current.confirmRestore(); });
    expect(mockLibDispatch).toHaveBeenCalledWith({ type: 'replace', books: [expect.objectContaining({ id: 'b1', filePath: 'file:///b1.epub' }), expect.objectContaining({ id: 'b9', title: 'Rain' })] });
    expect(mockFlashDispatch).toHaveBeenCalledWith({ type: 'replace', state: expect.objectContaining({ cards: [expect.objectContaining({ word: 'harbour' })] }) });
    expect(mockNotesDispatch).toHaveBeenCalled();
    expect(mockPatch).toHaveBeenCalledWith(expect.objectContaining({ theme: 'sepia' }));
    expect(result.current.message).toEqual({ kind: 'ok', text: 'Restored 1 book. 1 book needs its file: tap it in your library and choose the same EPUB.' });
    expect(result.current.pendingDescription).toBeNull();
  });

  it('leaves the data alone when the backup adds nothing, but still restores settings', async () => {
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue(aBackupFile({ books: [book] }));
    await act(async () => { await result.current.chooseFile(); });
    await act(async () => { result.current.confirmRestore(); });
    expect(mockLibDispatch).not.toHaveBeenCalled();
    expect(mockPatch).toHaveBeenCalled();
    expect(result.current.message?.text).toBe('Everything in that backup was already on this phone.');
  });
});

it('closes by going back', async () => {
  const { result } = await setup();
  result.current.close();
  expect(nav.goBack).toHaveBeenCalled();
});

describe('reading days', () => {
  const days = [{ day: '2026-12-14', seconds: 300, pages: 6 }];

  it('go into the backup file', async () => {
    mockReadingDays = days;
    const { result, d } = await setup();
    await act(async () => { await result.current.saveBackup(); });
    expect(d.writeTempFile).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('"readingDays"'));
  });

  it('come back on restore, joined with the phone\'s own', async () => {
    mockReadingDays = [{ day: '2026-12-15', seconds: 60, pages: 1 }];
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue(aBackupFile({}, days));
    await act(async () => { await result.current.chooseFile(); });
    expect(result.current.pendingDescription).toContain('1 reading day');
    await act(async () => { result.current.confirmRestore(); });
    expect(mockReadingDispatch).toHaveBeenCalledWith({ type: 'replace', days: [{ day: '2026-12-14', seconds: 300, pages: 6 }, { day: '2026-12-15', seconds: 60, pages: 1 }] });
    expect(result.current.message?.text).toContain('1 reading day');
  });

  it('are left alone when the backup adds nothing', async () => {
    mockReadingDays = days;
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue(aBackupFile({ books: [book] }, days));
    await act(async () => { await result.current.chooseFile(); });
    await act(async () => { result.current.confirmRestore(); });
    expect(mockReadingDispatch).not.toHaveBeenCalled();
  });
});

describe('shelves', () => {
  const backupShelves = [{ id: 's1', name: 'Tamil', bookIds: ['b9', 'b1'] }];

  it('go into the backup file', async () => {
    mockShelves = backupShelves;
    const { result, d } = await setup();
    await act(async () => { await result.current.saveBackup(); });
    expect(d.writeTempFile).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('"shelves"'));
  });

  it('come back on restore with the restored books on them', async () => {
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue(aBackupFile({}, undefined, backupShelves));
    await act(async () => { await result.current.chooseFile(); });
    expect(result.current.pendingDescription).toContain('1 shelf');
    await act(async () => { result.current.confirmRestore(); });
    expect(mockShelvesDispatch).toHaveBeenCalledWith({ type: 'replace', state: { shelves: [{ id: 's1', name: 'Tamil', bookIds: ['b9', 'b1'] }] } });
    expect(result.current.message?.text).toContain('1 shelf');
  });

  it('are left alone when the backup adds nothing', async () => {
    mockShelves = [{ id: 'mine', name: 'tamil', bookIds: ['b9', 'b1'] }];
    const { result, d } = await setup();
    d.pickTextFile.mockResolvedValue(aBackupFile({}, undefined, backupShelves));
    await act(async () => { await result.current.chooseFile(); });
    await act(async () => { result.current.confirmRestore(); });
    expect(mockShelvesDispatch).not.toHaveBeenCalled();
  });
});
