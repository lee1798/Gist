import { Share } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { useQuotesPresenter } from './useQuotesPresenter';

// Everything outside the presenter is faked, so this tests only the presenter's own behaviour.
let mockHighlights: object[] = [];
let mockBooks: object[] = [];
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('../flashcards/scheduler', () => ({ todayISO: () => '2026-12-16' }));
jest.mock('../annotations/AnnotationsProvider', () => ({ useAnnotations: () => ({ state: { highlights: mockHighlights, bookmarks: [] } }) }));
jest.mock('../library/LibraryProvider', () => ({ useLibrary: () => ({ books: mockBooks }) }));

const book = (id: string, o: object = {}) => ({ id, title: `Title ${id}`, author: `Author ${id}`, progress: 0.3, coverColor: '#000', filePath: `f${id}`, ...o });
const hl = (id: string, bookId: string, o: object = {}) => ({ id, bookId, locationKey: `epubcfi(/6/${id})`, text: `quote ${id}`, color: '#F9B4CC', label: 'Ch', createdAt: `2026-12-0${id}`, ...o });
const nav = { navigate: jest.fn(), goBack: jest.fn() };
const setup = async () => renderHook(() => useQuotesPresenter(nav as never));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  mockBooks = [book('a'), book('b'), book('m', { filePath: undefined, fileHash: 'h' })];
  mockHighlights = [hl('1', 'a'), hl('2', 'b', { note: 'my note' }), hl('3', 'm')];
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
});
afterEach(() => jest.useRealTimers());

it('lists every quote newest first with a count, and knows there are quotes', async () => {
  const { result } = await setup();
  expect(result.current.hasQuotes).toBe(true);
  expect(result.current.quotes.map((q) => q.id)).toEqual(['3', '2', '1']);
  expect(result.current.countLabel).toBe('3 quotes');
  expect(result.current.bookChips.map((b) => b.bookId).sort()).toEqual(['a', 'b', 'm']);
});

it('has no quotes at all', async () => {
  mockHighlights = [];
  const { result } = await setup();
  expect(result.current.hasQuotes).toBe(false);
  expect(result.current.countLabel).toBe('0 quotes');
});

describe('search and book filter', () => {
  it('searches and says how many of the total are shown', async () => {
    const { result } = await setup();
    await act(async () => { result.current.setQuery('my note'); });
    expect(result.current.quotes.map((q) => q.id)).toEqual(['2']);
    expect(result.current.countLabel).toBe('1 of 3 quotes');
  });
  it('filters by book and taps the same chip again to clear it', async () => {
    const { result } = await setup();
    await act(async () => { result.current.chooseBook('a'); });
    expect(result.current.quotes.map((q) => q.id)).toEqual(['1']);
    await act(async () => { result.current.chooseBook('a'); });
    expect(result.current.quotes).toHaveLength(3);
  });
  it('clears both', async () => {
    const { result } = await setup();
    await act(async () => { result.current.setQuery('zzz'); result.current.chooseBook('a'); });
    expect(result.current.quotes).toHaveLength(0);
    await act(async () => { result.current.clearFilters(); });
    expect(result.current.quotes).toHaveLength(3);
    expect(result.current.query).toBe('');
    expect(result.current.bookId).toBeNull();
  });
});

describe('opening', () => {
  it('opens the book at the quote', async () => {
    const { result } = await setup();
    await act(async () => { result.current.open(result.current.quotes.find((q) => q.id === '1')!); });
    expect(nav.navigate).toHaveBeenCalledWith('Reader', { bookId: 'a', jumpToCfi: 'epubcfi(/6/1)' });
  });
  it('explains when the book file is on another phone, then the message goes away', async () => {
    const { result } = await setup();
    await act(async () => { result.current.open(result.current.quotes.find((q) => q.id === '3')!); });
    expect(nav.navigate).not.toHaveBeenCalled();
    expect(result.current.notice).toMatch(/file is not on this phone/);
    await act(async () => { jest.advanceTimersByTime(2600); });
    expect(result.current.notice).toBeNull();
  });
});

describe('copy, share and export', () => {
  it('copies one quote with its source and says so', async () => {
    const { result } = await setup();
    await act(async () => { result.current.copy(result.current.quotes.find((q) => q.id === '1')!); });
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('“quote 1”\n— Title a, Author a');
    expect(result.current.notice).toBe('Copied');
  });
  it('shares one quote without the private note', async () => {
    const { result } = await setup();
    await act(async () => { result.current.share(result.current.quotes.find((q) => q.id === '2')!); });
    expect(Share.share).toHaveBeenCalledWith({ message: '“quote 2”\n— Title b, Author b' });
  });
  it('exports exactly what is shown, with notes', async () => {
    const { result } = await setup();
    await act(async () => { result.current.chooseBook('b'); });
    await act(async () => { result.current.exportText(); });
    const msg = (Share.share as jest.Mock).mock.calls[0][0].message as string;
    expect(msg).toContain('Exported 2026-12-16');
    expect(msg).toContain('“quote 2”\nNote: my note');
    expect(msg).not.toContain('quote 1');
  });
  it('says so when there is nothing to export', async () => {
    const { result } = await setup();
    await act(async () => { result.current.setQuery('zzz'); });
    await act(async () => { result.current.exportText(); });
    expect(Share.share).not.toHaveBeenCalled();
    expect(result.current.notice).toBe('No quotes to export.');
  });
});

it('closes by going back', async () => {
  (await setup()).result.current.close();
  expect(nav.goBack).toHaveBeenCalled();
});
