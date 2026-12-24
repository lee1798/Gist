import React, { createContext, useContext, useMemo, useReducer } from 'react';
import { emptyShelves, ShelvesAction, shelvesReducer, ShelvesState } from './reducer';

type Value = { state: ShelvesState; dispatch: React.Dispatch<ShelvesAction> };
const Ctx = createContext<Value | null>(null);

export function ShelvesProvider({ children, initial = emptyShelves }: { children: React.ReactNode; initial?: ShelvesState }) {
  const [state, dispatch] = useReducer(shelvesReducer, initial);
  const value = useMemo<Value>(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShelves(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useShelves must be used inside ShelvesProvider');
  return v;
}
