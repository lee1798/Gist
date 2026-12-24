import { summarize } from './summary';
import { statsView } from './view';

const TODAY = '2026-12-16';
const d = (day: string, seconds: number, pages = 0) => ({ day, seconds, pages });

it('is empty until something has been read', () => {
  const v = statsView(summarize([], TODAY));
  expect(v.empty).toBe(true);
  expect(v.streak).toBe('0 days');
  expect(v.streakNote).toBe('Read for a minute today to start a streak.');
  expect(v.bars.every((b) => b.fraction === 0)).toBe(true);
});

it('words the three tiles', () => {
  const v = statsView(summarize([d('2026-12-16', 750, 9), d('2026-12-12', 1800, 20), d('2026-11-01', 3600, 40)], TODAY));
  expect(v.empty).toBe(false);
  expect(v.tiles).toEqual([
    { key: 'today', title: 'Today', time: '13 min', pages: '9 pages' },
    { key: 'week', title: 'Last 7 days', time: '43 min', pages: '29 pages', note: 'About 6 min a day' },
    { key: 'all', title: 'All time', time: '1 h 43 min', pages: '69 pages', note: 'Read on 3 days' },
  ]);
});

describe('streak note', () => {
  it('shows the longest streak once today is read', () => {
    const v = statsView(summarize([d('2026-12-16', 100), d('2026-12-15', 100), d('2026-10-01', 100), d('2026-10-02', 100), d('2026-10-03', 100)], TODAY));
    expect(v.streak).toBe('2 days');
    expect(v.streakNote).toBe('Longest streak: 3 days');
  });
  it('asks the reader to read today when the streak is alive from yesterday', () => {
    const v = statsView(summarize([d('2026-12-15', 100), d('2026-12-14', 100)], TODAY));
    expect(v.streak).toBe('2 days');
    expect(v.streakNote).toBe('Read today to keep your streak going.');
  });
  it('says one day in the singular', () => expect(statsView(summarize([d('2026-12-16', 100)], TODAY)).streak).toBe('1 day'));
});

describe('chart', () => {
  const v = statsView(summarize([d('2026-12-16', 600, 8), d('2026-12-14', 300, 4), d('2026-12-13', 59)], TODAY));
  it('scales bars to the busiest day', () => {
    expect(v.bars.map((b) => b.fraction)).toEqual([0, 0, 0, 59 / 600, 0.5, 0, 1]);
  });
  it('describes each bar for screen readers', () => {
    expect(v.bars[6].description).toBe('Wed: 10 min, 8 pages');
    expect(v.bars[4].description).toBe('Mon: 5 min, 4 pages');
    expect(v.bars[3].description).toBe('Sun: less than a minute, 0 pages');
    expect(v.bars[0].description).toBe('Thu: no reading');
  });
});
