const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export type ReviewSummary = {
  title: string;
  message: string;
  /** Empty when nothing was reviewed. */
  stats: { label: string; value: string }[];
};

/** The "All done" page at the end of a review. */
export function reviewSummary(args: { reviewed: number; remembered: number; streakDays: number }): ReviewSummary {
  const { reviewed, remembered, streakDays } = args;
  if (reviewed === 0) return { title: 'Nothing to review', message: 'No words are due right now. Come back tomorrow.', stats: [] };
  return {
    title: 'All done for today',
    message: `You reviewed ${plural(reviewed, 'word', 'words')}. Your next review is tomorrow.`,
    stats: [
      { label: 'Reviewed', value: String(reviewed) },
      { label: 'Remembered', value: String(remembered) },
      { label: 'Streak', value: plural(streakDays, 'day', 'days') },
    ],
  };
}
