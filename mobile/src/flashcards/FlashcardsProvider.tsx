import React, { createContext, useCallback, useContext, useMemo, useReducer } from 'react';
import { dueCards, deckStats, emptyState, FlashState, flashReducer, FlashAction, recentCards, streak } from './reducer';
import { Card, CardInput, Rating, todayISO } from './scheduler';

type Value = {
  state: FlashState;
  today: string;
  due: Card[];
  stats: ReturnType<typeof deckStats>;
  streakDays: number;
  recent: Card[];
  addCard: (input: CardInput) => void;
  review: (id: string, rating: Rating) => void;
  hasWord: (word: string) => boolean;
  dispatch: React.Dispatch<FlashAction>;
};

const Ctx = createContext<Value | null>(null);

export function FlashcardsProvider({ children, initial = emptyState }: { children: React.ReactNode; initial?: FlashState }) {
  const [state, dispatch] = useReducer(flashReducer, initial);
  const today = todayISO();

  const addCard = useCallback((input: CardInput) => dispatch({ type: 'add', input, today: todayISO() }), []);
  const review = useCallback((id: string, rating: Rating) => dispatch({ type: 'review', id, rating, today: todayISO() }), []);
  const hasWord = useCallback((word: string) => state.cards.some((c) => c.word.toLowerCase() === word.toLowerCase()), [state.cards]);

  const value = useMemo<Value>(
    () => ({
      state,
      today,
      due: dueCards(state, today),
      stats: deckStats(state, today),
      streakDays: streak(state.reviewDates, today),
      recent: recentCards(state),
      addCard,
      review,
      hasWord,
      dispatch,
    }),
    [state, today, addCard, review, hasWord],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFlashcards(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFlashcards must be used inside FlashcardsProvider');
  return v;
}
