import React, { createContext, useCallback, useContext, useMemo, useReducer } from 'react';
import { ReadingDay } from '../interactors/stats/summary';
import { emptyReading, ReadingAction, readingReducer, ReadingState } from './reducer';

type Value = {
  state: ReadingState;
  /** Adds reading to a day. Called every few seconds at most, and never for a page turn. */
  record: (day: string, seconds: number, pages: number) => void;
  dispatch: React.Dispatch<ReadingAction>;
};

const Ctx = createContext<Value | null>(null);

export function ReadingStatsProvider({ children, initial = emptyReading }: { children: React.ReactNode; initial?: ReadingState | ReadingDay[] }) {
  const [state, dispatch] = useReducer(readingReducer, Array.isArray(initial) ? { days: initial } : initial);
  const record = useCallback((day: string, seconds: number, pages: number) => dispatch({ type: 'add', day, seconds, pages }), []);
  const value = useMemo<Value>(() => ({ state, record, dispatch }), [state, record]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReadingStats(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useReadingStats must be used inside ReadingStatsProvider');
  return v;
}
