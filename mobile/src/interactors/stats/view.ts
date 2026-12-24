import { formatDays, formatDuration, formatPages, MIN_READING_SECONDS, StatsSummary } from './summary';

export type StatsTile = { key: 'today' | 'week' | 'all'; title: string; time: string; pages: string; note?: string };
export type StatsBar = { day: string; label: string; /** 0 to 1, tallest day is 1 */ fraction: number; description: string };

export type StatsView = {
  empty: boolean;
  streak: string;
  streakNote: string;
  tiles: StatsTile[];
  bars: StatsBar[];
};

/** Everything the Statistics screen shows, as words and numbers ready to draw. */
export function statsView(s: StatsSummary): StatsView {
  const max = Math.max(...s.last7.map((d) => d.seconds));
  const readToday = s.today.seconds >= MIN_READING_SECONDS;
  const streakNote =
    s.streak === 0 ? 'Read for a minute today to start a streak.' : !readToday ? 'Read today to keep your streak going.' : `Longest streak: ${formatDays(s.longestStreak)}`;
  return {
    empty: !s.hasReading,
    streak: formatDays(s.streak),
    streakNote,
    tiles: [
      { key: 'today', title: 'Today', time: formatDuration(s.today.seconds), pages: formatPages(s.today.pages) },
      { key: 'week', title: 'Last 7 days', time: formatDuration(s.week.seconds), pages: formatPages(s.week.pages), note: `About ${formatDuration(s.week.averageSeconds)} a day` },
      { key: 'all', title: 'All time', time: formatDuration(s.total.seconds), pages: formatPages(s.total.pages), note: `Read on ${formatDays(s.total.daysRead)}` },
    ],
    bars: s.last7.map((d) => ({
      day: d.day,
      label: d.label,
      fraction: max > 0 ? d.seconds / max : 0,
      description: d.seconds > 0 || d.pages > 0 ? `${d.label}: ${formatDuration(d.seconds)}, ${formatPages(d.pages)}` : `${d.label}: no reading`,
    })),
  };
}
