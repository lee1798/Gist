import { useState } from 'react';
import { checkShelfName, newShelfId, shelfCountLabel, shelfCounts } from '../interactors/shelves/shelves';
import { useLibrary } from '../library/LibraryProvider';
import { useShelves } from '../shelves/ShelvesProvider';

/** Everything the Shelves screen knows and does, apart from drawing it. Naming rules live in src/interactors/shelves. */
export function useShelvesPresenter(navigation: { goBack: () => void }) {
  const { books } = useLibrary();
  const { state, dispatch } = useShelves();
  const [newName, setNewNameRaw] = useState('');
  const [newError, setNewError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditNameRaw] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const counts = shelfCounts(state.shelves, books);

  return {
    rows: state.shelves.map((s) => ({ id: s.id, name: s.name, countLabel: shelfCountLabel(counts[s.id]) })),
    newName,
    newError,
    editingId,
    editName,
    editError,
    deletingId,
    setNewName: (v: string) => {
      setNewNameRaw(v);
      setNewError(null);
    },
    addShelf: () => {
      const check = checkShelfName(newName, state.shelves);
      if (!check.ok) return setNewError(check.message);
      dispatch({ type: 'create', id: newShelfId(state.shelves), name: check.name });
      setNewNameRaw('');
      setNewError(null);
    },
    startRename: (id: string) => {
      setEditingId(id);
      setEditNameRaw(state.shelves.find((s) => s.id === id)?.name ?? '');
      setEditError(null);
      setDeletingId(null);
    },
    setEditName: (v: string) => {
      setEditNameRaw(v);
      setEditError(null);
    },
    saveRename: () => {
      if (!editingId) return;
      const check = checkShelfName(editName, state.shelves, editingId);
      if (!check.ok) return setEditError(check.message);
      dispatch({ type: 'rename', id: editingId, name: check.name });
      setEditingId(null);
    },
    cancelRename: () => setEditingId(null),
    askDelete: (id: string) => {
      setDeletingId(id);
      setEditingId(null);
    },
    confirmDelete: () => {
      if (deletingId) dispatch({ type: 'delete', id: deletingId });
      setDeletingId(null);
    },
    cancelDelete: () => setDeletingId(null),
    deletingName: state.shelves.find((s) => s.id === deletingId)?.name,
    close: () => navigation.goBack(),
  };
}
