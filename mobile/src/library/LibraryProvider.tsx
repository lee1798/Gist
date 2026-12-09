import React, { createContext, useContext, useMemo, useReducer } from 'react';
import { Book, sampleBooks } from '../data/sampleBooks';
import { LibraryAction, libraryReducer } from './reducer';

type Value = { books: Book[]; dispatch: React.Dispatch<LibraryAction> };
const Ctx = createContext<Value | null>(null);

export function LibraryProvider({ children, initial = sampleBooks }: { children: React.ReactNode; initial?: Book[] }) {
  const [books, dispatch] = useReducer(libraryReducer, initial);
  const value = useMemo(() => ({ books, dispatch }), [books]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLibrary(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLibrary must be used inside LibraryProvider');
  return v;
}
