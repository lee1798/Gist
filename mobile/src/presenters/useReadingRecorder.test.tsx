import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { FLUSH_EVERY_MS, useReadingRecorder } from './useReadingRecorder';

const mockRecord = jest.fn();
jest.mock('../stats/ReadingStatsProvider', () => ({ useReadingStats: () => ({ record: mockRecord }) }));

let clock = new Date('2026-12-16T10:00:00');
const now = () => clock;
const at = (iso: string) => { clock = new Date(iso); };
let appStateHandler: ((s: string) => void) | undefined;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  at('2026-12-16T10:00:00');
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, h: (s: string) => void) => {
    appStateHandler = h;
    return { remove: jest.fn() };
  }) as never);
});
afterEach(() => jest.useRealTimers());

const setup = async (bookId = 'b1') => renderHook(() => useReadingRecorder(bookId, now));

it('records nothing for the first move, which only sets the starting point', async () => {
  const { result, unmount } = await setup();
  await act(async () => { result.current(10); });
  await unmount();
  expect(mockRecord).not.toHaveBeenCalled();
});

it('adds time and pages every 15 seconds, not on every move', async () => {
  const { result } = await setup();
  await act(async () => { result.current(10); });
  at('2026-12-16T10:00:30');
  await act(async () => { result.current(11); });
  expect(mockRecord).not.toHaveBeenCalled();
  await act(async () => { jest.advanceTimersByTime(FLUSH_EVERY_MS); });
  expect(mockRecord).toHaveBeenCalledWith('2026-12-16', 30, 1);
  await act(async () => { jest.advanceTimersByTime(FLUSH_EVERY_MS); });
  expect(mockRecord).toHaveBeenCalledTimes(1); // nothing new to add
});

it('adds the rest when the reader closes', async () => {
  const { result, unmount } = await setup();
  await act(async () => { result.current(10); });
  at('2026-12-16T10:00:20');
  await act(async () => { result.current(11); });
  await unmount();
  expect(mockRecord).toHaveBeenCalledWith('2026-12-16', 20, 1);
});

it('adds the reading when the app goes to the background, and ignores the time away', async () => {
  const { result } = await setup();
  await act(async () => { result.current(10); });
  at('2026-12-16T10:00:40');
  await act(async () => { result.current(11); });
  await act(async () => { appStateHandler!('background'); });
  expect(mockRecord).toHaveBeenCalledWith('2026-12-16', 40, 1);
  at('2026-12-16T12:00:00'); // two hours later
  await act(async () => { result.current(12); }); // the starting point again: nothing counted
  at('2026-12-16T12:00:10');
  await act(async () => { result.current(13); });
  await act(async () => { appStateHandler!('background'); });
  expect(mockRecord).toHaveBeenLastCalledWith('2026-12-16', 10, 1);
});

it('does not stop for the app coming back to the foreground', async () => {
  const { result } = await setup();
  await act(async () => { result.current(10); });
  await act(async () => { appStateHandler!('active'); });
  at('2026-12-16T10:00:05');
  await act(async () => { result.current(11); });
  await act(async () => { jest.advanceTimersByTime(FLUSH_EVERY_MS); });
  expect(mockRecord).toHaveBeenCalledWith('2026-12-16', 5, 1);
});

it('keeps each day\'s reading on its own day when midnight passes', async () => {
  const { result } = await setup();
  at('2026-12-16T23:59:50');
  await act(async () => { result.current(10); });
  at('2026-12-16T23:59:58');
  await act(async () => { result.current(11); });
  at('2026-12-17T00:00:08');
  await act(async () => { result.current(12); });
  await act(async () => { jest.advanceTimersByTime(FLUSH_EVERY_MS); });
  expect(mockRecord).toHaveBeenNthCalledWith(1, '2026-12-16', 8, 1);
  expect(mockRecord).toHaveBeenNthCalledWith(2, '2026-12-17', 10, 1);
});

it('counts time but no pages while the place is not known yet', async () => {
  const { result, unmount } = await setup();
  await act(async () => { result.current(null); });
  at('2026-12-16T10:00:15');
  await act(async () => { result.current(null); });
  await unmount();
  expect(mockRecord).toHaveBeenCalledWith('2026-12-16', 15, 0);
});
