import { createStore, StoreApi } from 'zustand/vanilla';
import { defaultView, LibraryView, SortKey, StatusFilter } from '../interactors/library/view';

export type LibraryViewState = {
  view: LibraryView;
  setSort: (sort: SortKey) => void;
  setFilter: (filter: StatusFilter) => void;
  /** A shelf id, or null for the whole library. */
  setShelf: (shelf: string | null) => void;
  reset: () => void;
};

/**
 * The library's sort and filter. It lives outside the screen, so going to a book and back, rotating the phone
 * or switching tabs keeps it. It is saved to the database by PersistedProviders, so it also survives a restart.
 */
export function createLibraryViewStore(initial: LibraryView = defaultView): StoreApi<LibraryViewState> {
  return createStore<LibraryViewState>((set) => ({
    view: initial,
    setSort: (sort) => set((s) => (s.view.sort === sort ? s : { view: { ...s.view, sort } })),
    setFilter: (filter) => set((s) => (s.view.filter === filter ? s : { view: { ...s.view, filter } })),
    setShelf: (shelf) => set((s) => (s.view.shelf === shelf ? s : { view: { ...s.view, shelf } })),
    reset: () => set((s) => (s.view === defaultView ? s : { view: defaultView })),
  }));
}
