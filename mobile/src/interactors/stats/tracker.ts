/** Longest gap counted as reading time. After two minutes with no page turn the reader has probably put the phone down. */
export const IDLE_CAP_SECONDS = 120;
/** A move of more than this many places at once is a jump (contents, search, bookmark), not reading. */
export const MAX_PLACES_PER_MOVE = 3;

export type Tick = { at: number; place: number | null; bookId: string };

/**
 * What one move in the book adds to the reading log, given the move before it.
 * - Time is the gap since the last move, capped at IDLE_CAP_SECONDS. The first move in a book adds none.
 * - A page is one place forward in the book (the reader splits a book into about a page of text per place).
 *   Going back, staying put, jumping far, or not knowing the place yet adds no pages.
 */
export function trackMove(prev: Tick | null, next: Tick): { seconds: number; pages: number } {
  if (!prev || prev.bookId !== next.bookId) return { seconds: 0, pages: 0 };
  const gap = (next.at - prev.at) / 1000;
  const seconds = gap > 0 ? Math.min(Math.round(gap), IDLE_CAP_SECONDS) : 0;
  let pages = 0;
  if (prev.place !== null && next.place !== null) {
    const delta = next.place - prev.place;
    if (delta >= 1 && delta <= MAX_PLACES_PER_MOVE) pages = delta;
  }
  return { seconds, pages };
}
