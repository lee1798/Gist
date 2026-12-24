import { addDays, format, parseISO } from 'date-fns';

export type ReadingDay = { day: string; seconds: number; pages: number };

/** A day counts as a reading day, and keeps the streak going, from one minute of reading. */
export const MIN_READING_SECONDS = 60;

export type StatsSummary = {
  today: { seconds: number; pages: number };
  week: { seconds: number; pages: number; averageSeconds: number };
  total: { seconds: number; pages: number; daysRead: number };
  streak: number;
  longestStreak: number;
  /** The last seven days, oldest first, for the chart. */
  last7: { day: string; label: string; seconds: number; pages: number }[];
  /** False until there is any reading at all. */
  hasReading: boolean;
};

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

const isReadingDay = (d: ReadingDay | undefined): boolean => !!d && d.seconds >= MIN_READING_SECONDS;

export function summarize(days: ReadingDay[], today: string): StatsSummary {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const t = parseISO(today);

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(t, i - 6);
    const key = iso(d);
    const rec = byDay.get(key);
    return { day: key, label: format(d, 'EEE'), seconds: rec?.seconds ?? 0, pages: rec?.pages ?? 0 };
  });
  const weekSeconds = last7.reduce((n, d) => n + d.seconds, 0);
  const weekPages = last7.reduce((n, d) => n + d.pages, 0);

  // Current streak: back from today, or from yesterday if today has not reached a minute yet.
  let cursor = isReadingDay(byDay.get(today)) ? t : addDays(t, -1);
  let streak = 0;
  while (isReadingDay(byDay.get(iso(cursor)))) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  // Longest streak anywhere in the log.
  const readingDays = days.filter(isReadingDay).map((d) => d.day).sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of readingDays) {
    run = prev !== null && iso(addDays(parseISO(prev), 1)) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = day;
  }

  const total = days.reduce((a, d) => ({ seconds: a.seconds + d.seconds, pages: a.pages + d.pages }), { seconds: 0, pages: 0 });
  const todayRec = byDay.get(today);
  return {
    today: { seconds: todayRec?.seconds ?? 0, pages: todayRec?.pages ?? 0 },
    week: { seconds: weekSeconds, pages: weekPages, averageSeconds: Math.round(weekSeconds / 7) },
    total: { ...total, daysRead: readingDays.length },
    streak,
    longestStreak: longest,
    last7,
    hasReading: total.seconds > 0 || total.pages > 0,
  };
}

/** "45 min", "1 h 05 min", "12 h". Under a minute says "less than a minute", and nothing says "0 min". */
export function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0 min';
  if (seconds < 60) return 'less than a minute';
  const totalMin = Math.round(seconds / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')} min`;
}

export const formatPages = (n: number): string => `${n.toLocaleString('en-US')} ${n === 1 ? 'page' : 'pages'}`;

export const formatDays = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`;

/** Adds reading to a day, keeping the log sorted by day. Does not change the list it is given. */
export function addReading(days: ReadingDay[], day: string, seconds: number, pages: number): ReadingDay[] {
  if (seconds <= 0 && pages <= 0) return days;
  const i = days.findIndex((d) => d.day === day);
  if (i >= 0) return days.map((d, j) => (j === i ? { day, seconds: d.seconds + Math.max(0, seconds), pages: d.pages + Math.max(0, pages) } : d));
  return [...days, { day, seconds: Math.max(0, seconds), pages: Math.max(0, pages) }].sort((a, b) => a.day.localeCompare(b.day));
}

/** Joins two logs without ever counting a day twice: for each day the larger numbers win. Used when restoring a backup. */
export function mergeReadingDays(a: ReadingDay[], b: ReadingDay[]): ReadingDay[] {
  const map = new Map(a.map((d) => [d.day, d]));
  for (const d of b) {
    const mine = map.get(d.day);
    map.set(d.day, mine ? { day: d.day, seconds: Math.max(mine.seconds, d.seconds), pages: Math.max(mine.pages, d.pages) } : d);
  }
  return [...map.values()].sort((x, y) => x.day.localeCompare(y.day));
}
