import type { LibraryAction } from '../../library/reducer';

/** Where the reader is, as the page engine reports it. page/pages count inside the chapter; place/places count over the whole book. */
export type ReaderLocation = { cfi: string; percentage: number | null; chapter: string; page?: number | null; pages?: number | null; place?: number | null; places?: number | null };

/** Keeps only the fields the screen uses (drops atStart and atEnd). */
export function toLocation(info: ReaderLocation & { atStart?: boolean; atEnd?: boolean }): ReaderLocation {
  return { cfi: info.cfi, percentage: info.percentage, chapter: info.chapter, page: info.page, pages: info.pages, place: info.place, places: info.places };
}

/** The library change to save when the reader moves, or null when the engine has no percentage yet. */
export function progressAction(bookId: string, info: Pick<ReaderLocation, 'cfi' | 'percentage'>, today: string): LibraryAction | null {
  if (info.percentage === null) return null;
  return { type: 'setProgress', id: bookId, progress: info.percentage, cfi: info.cfi, today };
}

/** The small line under the progress bar, for example "3 / 9756 · 45% read". */
export function positionLine(loc: ReaderLocation | null, pageTurn: 'pages' | 'scroll', progress: number): string {
  const parts: string[] = [];
  if (loc?.place != null && loc.places) parts.push(`${loc.place + 1} / ${loc.places}`);
  else if (loc?.pages && loc.pages > 1 && pageTurn === 'pages') parts.push(`Page ${loc.page} of ${loc.pages} in this chapter`);
  parts.push(`${Math.round(progress * 100)}% read`);
  return parts.join(' · ');
}

/** Index of the current chapter in the table of contents, or -1 when it is not listed. */
export function tocIndexFor(toc: { label: string }[] | undefined, chapter: string | undefined): number {
  return (toc ?? []).findIndex((t) => t.label.trim() === (chapter ?? '').trim());
}

/**
 * Hiding the status bar can make the phone report a smaller top inset. Keeping the largest one seen
 * stops the text from jumping every time the controls appear or disappear.
 */
export function largestInsets(seen: { top: number; bottom: number }, now: { top: number; bottom: number }): { top: number; bottom: number } {
  return { top: Math.max(seen.top, now.top), bottom: Math.max(seen.bottom, now.bottom) };
}
