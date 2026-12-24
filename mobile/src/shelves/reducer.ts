export type Shelf = { id: string; name: string; bookIds: string[] };
export type ShelvesState = { shelves: Shelf[] };
export const emptyShelves: ShelvesState = { shelves: [] };

export type ShelvesAction =
  | { type: 'create'; id: string; name: string }
  | { type: 'rename'; id: string; name: string }
  | { type: 'delete'; id: string }
  /** Puts the book on the shelf, or takes it off if it is already there. */
  | { type: 'toggleBook'; shelfId: string; bookId: string }
  /** The book was removed from the library, so it leaves every shelf. */
  | { type: 'removeBook'; bookId: string }
  | { type: 'replace'; state: ShelvesState };

export function shelvesReducer(state: ShelvesState, action: ShelvesAction): ShelvesState {
  switch (action.type) {
    case 'create':
      if (state.shelves.some((s) => s.id === action.id)) return state;
      return { shelves: [...state.shelves, { id: action.id, name: action.name, bookIds: [] }] };
    case 'rename':
      return { shelves: state.shelves.map((s) => (s.id === action.id ? { ...s, name: action.name } : s)) };
    case 'delete':
      return { shelves: state.shelves.filter((s) => s.id !== action.id) };
    case 'toggleBook':
      return {
        shelves: state.shelves.map((s) => {
          if (s.id !== action.shelfId) return s;
          return s.bookIds.includes(action.bookId) ? { ...s, bookIds: s.bookIds.filter((b) => b !== action.bookId) } : { ...s, bookIds: [...s.bookIds, action.bookId] };
        }),
      };
    case 'removeBook': {
      if (!state.shelves.some((s) => s.bookIds.includes(action.bookId))) return state;
      return { shelves: state.shelves.map((s) => (s.bookIds.includes(action.bookId) ? { ...s, bookIds: s.bookIds.filter((b) => b !== action.bookId) } : s)) };
    }
    case 'replace':
      return action.state;
  }
}
