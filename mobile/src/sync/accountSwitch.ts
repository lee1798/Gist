import { AppData } from './records';

export const hasLocalData = (d: AppData): boolean =>
  d.books.length > 0 || d.flash.cards.length > 0 || d.annotations.bookmarks.length > 0 || d.annotations.highlights.length > 0;

/**
 * True when the data on this phone belongs to a different account than the one now signing in,
 * so the person must choose: start clean, or keep it. Guest data (no owner yet) is never asked about.
 */
export function needsAccountChoice(dataOwner: string | null, email: string, d: AppData): boolean {
  return !!dataOwner && dataOwner.trim().toLowerCase() !== email.trim().toLowerCase() && hasLocalData(d);
}
