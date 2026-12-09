// Simplified spaced repetition (SM-2 style). Pure functions, so they are easy to test.
// Dates are plain 'YYYY-MM-DD' strings so tests don't depend on the time zone.

export type Rating = 'again' | 'hard' | 'good' | 'easy';

export type Card = {
  id: string;
  word: string;
  translation: string; // Tamil
  meaning: string;
  sentence?: string;
  book?: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
};

export type CardInput = Pick<Card, 'word' | 'translation' | 'meaning'> & Partial<Pick<Card, 'sentence' | 'book'>>;

export const START_EASE = 2.5;
export const MIN_EASE = 1.3;
export const MAX_EASE = 3.0;
export const KNOWN_AFTER_DAYS = 21;

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function newCard(input: CardInput, today: string, id: string = `${input.word.toLowerCase()}-${today}`): Card {
  return {
    ...input,
    id,
    easeFactor: START_EASE,
    intervalDays: 0,
    repetitions: 0,
    dueDate: today, // new cards are due straight away
    createdAt: today,
    updatedAt: today,
  };
}

const clampEase = (e: number) => Math.round(Math.min(MAX_EASE, Math.max(MIN_EASE, e)) * 100) / 100;

/** What would happen to the card for each rating. */
export function outcome(card: Card, rating: Rating): { intervalDays: number; easeFactor: number; repetitions: number } {
  const { repetitions: reps, intervalDays: days, easeFactor: ease } = card;
  const goodDays = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(days * ease);

  switch (rating) {
    case 'again':
      return { intervalDays: 1, easeFactor: clampEase(ease - 0.2), repetitions: 0 };
    case 'hard':
      return {
        intervalDays: Math.min(goodDays, reps === 0 ? 1 : Math.max(1, Math.round(days * 1.2))),
        easeFactor: clampEase(ease - 0.15),
        repetitions: reps + 1,
      };
    case 'good':
      return { intervalDays: goodDays, easeFactor: ease, repetitions: reps + 1 };
    case 'easy':
      return {
        intervalDays: Math.max(goodDays + 1, Math.round(goodDays * 1.3)),
        easeFactor: clampEase(ease + 0.15),
        repetitions: reps + 1,
      };
  }
}

export function nextReview(card: Card, rating: Rating, today: string): Card {
  const o = outcome(card, rating);
  return { ...card, ...o, dueDate: addDays(today, o.intervalDays), updatedAt: today };
}

export function formatInterval(days: number): string {
  if (days <= 1) return '1 day';
  if (days < 14) return `${days} days`;
  if (days < 60) return `${Math.round(days / 7)} weeks`;
  return `${Math.round(days / 30)} months`;
}

export function previewIntervals(card: Card): Record<Rating, string> {
  return {
    again: formatInterval(outcome(card, 'again').intervalDays),
    hard: formatInterval(outcome(card, 'hard').intervalDays),
    good: formatInterval(outcome(card, 'good').intervalDays),
    easy: formatInterval(outcome(card, 'easy').intervalDays),
  };
}

export const isDue = (card: Card, today: string) => card.dueDate <= today;

export type CardStatus = 'new' | 'learning' | 'known';
export function cardStatus(card: Card): CardStatus {
  if (card.repetitions === 0 && card.intervalDays === 0) return 'new';
  return card.intervalDays >= KNOWN_AFTER_DAYS ? 'known' : 'learning';
}
