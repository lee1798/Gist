import { renderHook } from '@testing-library/react-native';
import { useStatsPresenter } from './useStatsPresenter';

let mockDays: { day: string; seconds: number; pages: number }[] = [];
jest.mock('../stats/ReadingStatsProvider', () => ({ useReadingStats: () => ({ state: { days: mockDays } }) }));
jest.mock('../flashcards/scheduler', () => ({ todayISO: () => '2026-12-16' }));

const nav = { goBack: jest.fn() };

it('is empty with no reading', async () => {
  mockDays = [];
  const { result } = await renderHook(() => useStatsPresenter(nav));
  expect(result.current.empty).toBe(true);
  expect(result.current.streak).toBe('0 days');
  expect(result.current.bars).toHaveLength(7);
});

it('summarises the saved days as of today', async () => {
  mockDays = [{ day: '2026-12-16', seconds: 600, pages: 8 }, { day: '2026-12-15', seconds: 300, pages: 4 }];
  const { result } = await renderHook(() => useStatsPresenter(nav));
  expect(result.current.empty).toBe(false);
  expect(result.current.streak).toBe('2 days');
  expect(result.current.tiles[0]).toMatchObject({ key: 'today', time: '10 min', pages: '8 pages' });
  expect(result.current.tiles[2]).toMatchObject({ key: 'all', time: '15 min', pages: '12 pages' });
});

it('closes by going back', async () => {
  const { result } = await renderHook(() => useStatsPresenter(nav));
  result.current.close();
  expect(nav.goBack).toHaveBeenCalled();
});
