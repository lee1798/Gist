import type { Card, Rating } from '../../flashcards/scheduler';

/** The buttons under a revealed card, in order. */
export const ratings: { key: Rating; label: string }[] = [
  { key: 'again', label: 'Again' },
  { key: 'hard', label: 'Hard' },
  { key: 'good', label: 'Good' },
  { key: 'easy', label: 'Easy' },
];

/** The queue is fixed when the review starts, so rating a card does not shuffle the others. */
export const startQueue = (due: Card[]): string[] => due.map((c) => c.id);

/** The card to show now, or undefined when the queue is used up or the card was deleted meanwhile. */
export const currentCard = (cards: Card[], queue: string[], index: number): Card | undefined => cards.find((c) => c.id === queue[index]);

export const isFinished = (queue: string[], index: number, card: Card | undefined): boolean => index >= queue.length || !card;

/** How far through the queue, 0 to 1. An empty queue counts as 0, never NaN. */
export const progressFraction = (index: number, total: number): number => (total > 0 ? index / total : 0);

/** Good and Easy count as remembered. Again plays the "warn" buzz; the others the plain one. */
export function ratingEffect(rating: Rating): { remembered: boolean; haptic: 'warn' | 'select' } {
  return { remembered: rating === 'good' || rating === 'easy', haptic: rating === 'again' ? 'warn' : 'select' };
}

export const cardLabel = (word: string, revealed: boolean): string => (revealed ? `${word}, answer shown` : `${word}. Tap to show the answer`);

export const ratingLabel = (label: string, interval: string): string => `${label}, next review in ${interval}`;
