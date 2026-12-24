import { IDLE_CAP_SECONDS, MAX_PLACES_PER_MOVE, trackMove } from './tracker';
import { addReading, formatDays, formatDuration, formatPages, mergeReadingDays, MIN_READING_SECONDS, ReadingDay, summarize } from './summary';

const tick = (sec: number, place: number | null, bookId = 'b1') => ({ at: sec * 1000, place, bookId });

describe('trackMove', () => {
  it('adds nothing for the first move, or when the book changes', () => {
    expect(trackMove(null, tick(10, 5))).toEqual({ seconds: 0, pages: 0 });
    expect(trackMove(tick(0, 5, 'a'), tick(30, 6, 'b'))).toEqual({ seconds: 0, pages: 0 });
  });
  it('counts the time since the last move and one page forward', () => {
    expect(trackMove(tick(0, 5), tick(45, 6))).toEqual({ seconds: 45, pages: 1 });
  });
  it('caps a long gap, since the phone was probably put down', () => {
    expect(trackMove(tick(0, 5), tick(3600, 6))).toEqual({ seconds: IDLE_CAP_SECONDS, pages: 1 });
  });
  it('counts a short forward skip as several pages, but not a jump', () => {
    expect(trackMove(tick(0, 5), tick(10, 5 + MAX_PLACES_PER_MOVE)).pages).toBe(MAX_PLACES_PER_MOVE);
    expect(trackMove(tick(0, 5), tick(10, 5 + MAX_PLACES_PER_MOVE + 1)).pages).toBe(0);
    expect(trackMove(tick(0, 5), tick(10, 400)).pages).toBe(0);
  });
  it('counts no pages going back or staying put, but still counts the time', () => {
    expect(trackMove(tick(0, 5), tick(20, 4))).toEqual({ seconds: 20, pages: 0 });
    expect(trackMove(tick(0, 5), tick(20, 5))).toEqual({ seconds: 20, pages: 0 });
  });
  it('counts only time when the place is not known yet', () => {
    expect(trackMove(tick(0, null), tick(20, 6))).toEqual({ seconds: 20, pages: 0 });
    expect(trackMove(tick(0, 5), tick(20, null))).toEqual({ seconds: 20, pages: 0 });
  });
  it('ignores a clock that went backwards', () => expect(trackMove(tick(100, 5), tick(50, 6))).toEqual({ seconds: 0, pages: 1 }));
});

const day = (d: string, seconds: number, pages = 0): ReadingDay => ({ day: d, seconds, pages });

describe('summarize', () => {
  const TODAY = '2026-12-16'; // a Wednesday

  it('is all zeros and says there is no reading yet', () => {
    const s = summarize([], TODAY);
    expect(s.hasReading).toBe(false);
    expect(s.today).toEqual({ seconds: 0, pages: 0 });
    expect(s.streak).toBe(0);
    expect(s.longestStreak).toBe(0);
    expect(s.last7).toHaveLength(7);
    expect(s.last7.every((d) => d.seconds === 0)).toBe(true);
  });

  it('adds up today, the week and all time', () => {
    const s = summarize([day('2026-12-16', 600, 10), day('2026-12-12', 1200, 20), day('2026-12-09', 900, 9), day('2026-11-01', 3000, 50)], TODAY);
    expect(s.today).toEqual({ seconds: 600, pages: 10 });
    expect(s.week).toEqual({ seconds: 1800, pages: 30, averageSeconds: Math.round(1800 / 7) }); // Dec 10-16: the 9th is outside
    expect(s.total).toEqual({ seconds: 5700, pages: 89, daysRead: 4 });
    expect(s.hasReading).toBe(true);
  });

  it('gives the last seven days oldest first, with weekday labels', () => {
    const s = summarize([day('2026-12-14', 120, 2)], TODAY);
    expect(s.last7.map((d) => d.day)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']);
    expect(s.last7.map((d) => d.label)).toEqual(['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed']);
    expect(s.last7[4]).toEqual({ day: '2026-12-14', label: 'Mon', seconds: 120, pages: 2 });
  });

  describe('streak', () => {
    it('counts days back from today', () => {
      expect(summarize([day('2026-12-16', 90), day('2026-12-15', 300), day('2026-12-14', 61)], TODAY).streak).toBe(3);
    });
    it('keeps yesterday\'s streak alive until today is read', () => {
      expect(summarize([day('2026-12-15', 300), day('2026-12-14', 300)], TODAY).streak).toBe(2);
    });
    it('is broken by a missed day', () => {
      expect(summarize([day('2026-12-16', 300), day('2026-12-14', 300)], TODAY).streak).toBe(1);
      expect(summarize([day('2026-12-13', 300), day('2026-12-12', 300)], TODAY).streak).toBe(0);
    });
    it('needs a full minute to count a day', () => {
      expect(summarize([day('2026-12-16', MIN_READING_SECONDS - 1)], TODAY).streak).toBe(0);
      expect(summarize([day('2026-12-16', MIN_READING_SECONDS)], TODAY).streak).toBe(1);
    });
    it('crosses month and year ends', () => {
      expect(summarize([day('2027-01-01', 100), day('2026-12-31', 100), day('2026-12-30', 100)], '2027-01-01').streak).toBe(3);
    });
    it('finds the longest streak anywhere, separate from the current one', () => {
      const s = summarize([day('2026-10-01', 100), day('2026-10-02', 100), day('2026-10-03', 100), day('2026-10-04', 100), day('2026-12-16', 100)], TODAY);
      expect(s.longestStreak).toBe(4);
      expect(s.streak).toBe(1);
    });
    it('does not count short days in the longest streak, and does not need sorted input', () => {
      const s = summarize([day('2026-10-03', 100), day('2026-10-01', 100), day('2026-10-02', 10)], TODAY);
      expect(s.longestStreak).toBe(1);
      expect(s.total.daysRead).toBe(2);
    });
  });
});

describe('formatting', () => {
  it.each([
    [0, '0 min'], [-5, '0 min'], [30, 'less than a minute'], [60, '1 min'], [89, '1 min'], [90, '2 min'], [45 * 60, '45 min'],
    [3600, '1 h'], [3900, '1 h 05 min'], [12 * 3600, '12 h'], [3600 * 12 + 1800, '12 h 30 min'],
  ])('duration %s -> %s', (s, text) => expect(formatDuration(s)).toBe(text));
  it('words pages and days with singular and thousands', () => {
    expect(formatPages(1)).toBe('1 page');
    expect(formatPages(0)).toBe('0 pages');
    expect(formatPages(1234)).toBe('1,234 pages');
    expect(formatDays(1)).toBe('1 day');
    expect(formatDays(9)).toBe('9 days');
  });
});

describe('addReading', () => {
  it('adds to a day that exists', () => expect(addReading([day('2026-12-16', 60, 1)], '2026-12-16', 30, 2)).toEqual([day('2026-12-16', 90, 3)]));
  it('starts a new day and keeps the log in order', () => {
    expect(addReading([day('2026-12-16', 60), day('2026-12-10', 60)], '2026-12-12', 5, 1).map((d) => d.day)).toEqual(['2026-12-10', '2026-12-12', '2026-12-16']);
  });
  it('ignores nothing-to-add and never goes negative', () => {
    const log = [day('2026-12-16', 60)];
    expect(addReading(log, '2026-12-16', 0, 0)).toBe(log);
    expect(addReading(log, '2026-12-16', -5, 3)).toEqual([day('2026-12-16', 60, 3)]);
  });
  it('does not change the list it is given', () => {
    const log = [day('2026-12-16', 60)];
    addReading(log, '2026-12-16', 30, 1);
    expect(log).toEqual([day('2026-12-16', 60)]);
  });
});

describe('mergeReadingDays', () => {
  it('keeps the larger numbers for a day in both, so restoring twice never double counts', () => {
    const mine = [day('2026-12-15', 100, 5), day('2026-12-16', 50, 1)];
    const theirs = [day('2026-12-15', 400, 3), day('2026-12-14', 60, 2)];
    const merged = mergeReadingDays(mine, theirs);
    expect(merged).toEqual([day('2026-12-14', 60, 2), day('2026-12-15', 400, 5), day('2026-12-16', 50, 1)]);
    expect(mergeReadingDays(merged, theirs)).toEqual(merged);
  });
});
