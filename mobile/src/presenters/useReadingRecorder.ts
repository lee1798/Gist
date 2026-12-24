import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { todayISO } from '../flashcards/scheduler';
import { Tick, trackMove } from '../interactors/stats/tracker';
import { useReadingStats } from '../stats/ReadingStatsProvider';

/** How often reading that has built up in memory is added to the saved log. */
export const FLUSH_EVERY_MS = 15_000;

/**
 * Turns the reader's moves into reading time and pages in the saved log (see trackMove for the rules).
 * Reading builds up in memory and is added every 15 seconds, when the app goes to the background, and when
 * the reader closes, so a page turn never causes a save. Time on the very first page before the first turn is not counted.
 */
export function useReadingRecorder(bookId: string, now: () => Date = () => new Date()) {
  const { record } = useReadingStats();
  const last = useRef<Tick | null>(null);
  const pending = useRef({ day: '', seconds: 0, pages: 0 });

  const flush = useCallback(() => {
    const p = pending.current;
    if (p.seconds > 0 || p.pages > 0) record(p.day, p.seconds, p.pages);
    pending.current = { day: p.day, seconds: 0, pages: 0 };
  }, [record]);

  useEffect(() => {
    const timer = setInterval(flush, FLUSH_EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') {
        flush();
        last.current = null; // time away from the phone is not reading
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
      flush();
    };
  }, [flush]);

  /** Call on every move in the book, with the place in the whole book if it is known yet. */
  return useCallback(
    (place: number | null) => {
      const at = now();
      const tick: Tick = { at: at.getTime(), place, bookId };
      const gained = trackMove(last.current, tick);
      last.current = tick;
      const day = todayISO(at);
      if (pending.current.day !== day) {
        flush(); // a new day started: keep each day's reading on its own day
        pending.current = { day, seconds: 0, pages: 0 };
      }
      pending.current.seconds += gained.seconds;
      pending.current.pages += gained.pages;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookId, flush],
  );
}
