import React, { createContext, useContext, useRef } from 'react';
import { useStore } from 'zustand';
import { StoreApi } from 'zustand/vanilla';
import { LibraryView } from '../interactors/library/view';
import { createLibraryViewStore, LibraryViewState } from './libraryViewStore';

const Ctx = createContext<StoreApi<LibraryViewState> | null>(null);

export function LibraryViewProvider({ initial, children }: { initial?: LibraryView; children: React.ReactNode }) {
  const store = useRef<StoreApi<LibraryViewState> | undefined>(undefined);
  if (!store.current) store.current = createLibraryViewStore(initial);
  return <Ctx.Provider value={store.current}>{children}</Ctx.Provider>;
}

export function useLibraryView(): LibraryViewState {
  const store = useContext(Ctx);
  if (!store) throw new Error('useLibraryView must be used inside LibraryViewProvider');
  return useStore(store);
}
