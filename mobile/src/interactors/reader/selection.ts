import type { Highlight } from '../../annotations/reducer';

export type Selection = { text: string; cfi: string };

const PHRASE = /^[A-Za-z][A-Za-z'’-]*( [A-Za-z][A-Za-z'’-]*){0,5}$/;

/**
 * The text to send to the translator, or null when the selection is not something it can translate.
 * The server translates one word or a short phrase: English letters only, up to six words, up to 80 characters.
 */
export function translatablePhrase(selection: Selection | null): string | null {
  if (!selection) return null;
  const clean = selection.text.trim().replace(/\s+/g, ' ');
  return PHRASE.test(clean) && selection.text.length <= 80 ? clean : null;
}

/** The highlight to save for a selection. An empty or spaces-only note means no note. */
export function buildHighlight(args: { bookId: string; selection: Selection; color: string; note: string; chapter: string | undefined; today: string }): Omit<Highlight, 'id'> {
  const { bookId, selection, color, note, chapter, today } = args;
  return { bookId, locationKey: selection.cfi, text: selection.text, color, note: note.trim() || undefined, label: chapter || 'Highlight', createdAt: today };
}

/** What the page engine needs to draw this book's saved highlights. */
export function highlightsForEngine(highlights: Highlight[], bookId: string): { cfi: string; color: string }[] {
  return highlights.filter((h) => h.bookId === bookId).map((h) => ({ cfi: h.locationKey, color: h.color }));
}
