import { useMemo } from 'react';
import { todayISO } from '../flashcards/scheduler';
import { summarize } from '../interactors/stats/summary';
import { statsView } from '../interactors/stats/view';
import { useReadingStats } from '../stats/ReadingStatsProvider';

/** Everything the Statistics screen knows, apart from drawing it. Wording and numbers come from src/interactors/stats. */
export function useStatsPresenter(navigation: { goBack: () => void }) {
  const { state } = useReadingStats();
  const view = useMemo(() => statsView(summarize(state.days, todayISO())), [state.days]);
  return { ...view, close: () => navigation.goBack() };
}
