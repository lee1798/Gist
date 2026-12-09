import { addDays, Card, CardInput, cardStatus, isDue, newCard, nextReview, Rating } from './scheduler';

export type FlashState = {
  cards: Card[];
  reviewDates: string[]; // days on which at least one card was reviewed, 'YYYY-MM-DD'
};

export type FlashAction =
  | { type: 'replace'; state: FlashState } // after a sync
  | { type: 'add'; input: CardInput; today: string; id?: string }
  | { type: 'review'; id: string; rating: Rating; today: string }
  | { type: 'remove'; id: string };

export const emptyState: FlashState = { cards: [], reviewDates: [] };

export function flashReducer(state: FlashState, action: FlashAction): FlashState {
  switch (action.type) {
    case 'replace':
      return action.state;
    case 'add': {
      const exists = state.cards.some((c) => c.word.toLowerCase() === action.input.word.toLowerCase());
      if (exists) return state; // saving the same word twice does nothing
      return { ...state, cards: [...state.cards, newCard(action.input, action.today, action.id)] };
    }
    case 'review': {
      const card = state.cards.find((c) => c.id === action.id);
      if (!card) return state;
      const reviewed = nextReview(card, action.rating, action.today);
      return {
        cards: state.cards.map((c) => (c.id === action.id ? reviewed : c)),
        reviewDates: state.reviewDates.includes(action.today) ? state.reviewDates : [...state.reviewDates, action.today],
      };
    }
    case 'remove':
      return { ...state, cards: state.cards.filter((c) => c.id !== action.id) };
  }
}

/** Cards due today, oldest due date first. */
export function dueCards(state: FlashState, today: string): Card[] {
  return state.cards
    .filter((c) => isDue(c, today))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt.localeCompare(b.createdAt) || a.word.localeCompare(b.word));
}

export function deckStats(state: FlashState, today: string) {
  const counts = { new: 0, learning: 0, known: 0 };
  state.cards.forEach((c) => {
    counts[cardStatus(c)]++;
  });
  return { ...counts, total: state.cards.length, due: dueCards(state, today).length };
}

/** Days in a row with a review, counting back from today (or from yesterday if you haven't reviewed yet today). */
export function streak(reviewDates: string[], today: string): number {
  const set = new Set(reviewDates);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function recentCards(state: FlashState, count = 4): Card[] {
  return [...state.cards].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.word.localeCompare(a.word)).slice(0, count);
}
