import { emptyReading, readingReducer } from './reducer';

it('adds reading to a day and keeps the log in order', () => {
  let s = readingReducer(emptyReading, { type: 'add', day: '2026-12-16', seconds: 60, pages: 2 });
  s = readingReducer(s, { type: 'add', day: '2026-12-10', seconds: 30, pages: 1 });
  s = readingReducer(s, { type: 'add', day: '2026-12-16', seconds: 15, pages: 1 });
  expect(s.days).toEqual([{ day: '2026-12-10', seconds: 30, pages: 1 }, { day: '2026-12-16', seconds: 75, pages: 3 }]);
});

it('returns the same state when there is nothing to add, so nothing is saved or redrawn', () => {
  const s = readingReducer(emptyReading, { type: 'add', day: '2026-12-16', seconds: 0, pages: 0 });
  expect(s).toBe(emptyReading);
});

it('replaces the log', () => {
  expect(readingReducer(emptyReading, { type: 'replace', days: [{ day: '2026-12-01', seconds: 9, pages: 1 }] }).days).toHaveLength(1);
});
