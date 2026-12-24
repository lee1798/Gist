import { act, renderHook } from '@testing-library/react-native';
import { useShelvesPresenter } from './useShelvesPresenter';

const mockDispatch = jest.fn();
let mockShelves: { id: string; name: string; bookIds: string[] }[] = [];
jest.mock('../library/LibraryProvider', () => ({ useLibrary: () => ({ books: [{ id: 'a' }, { id: 'b' }] }) }));
jest.mock('../shelves/ShelvesProvider', () => ({ useShelves: () => ({ state: { shelves: mockShelves }, dispatch: mockDispatch }) }));

const nav = { goBack: jest.fn() };
const setup = async () => renderHook(() => useShelvesPresenter(nav));

beforeEach(() => {
  jest.clearAllMocks();
  mockShelves = [{ id: 's1', name: 'Tamil', bookIds: ['a', 'gone'] }, { id: 's2', name: 'To read', bookIds: [] }];
});

it('lists shelves with how many of their books are still in the library', async () => {
  const { result } = await setup();
  expect(result.current.rows).toEqual([{ id: 's1', name: 'Tamil', countLabel: '1 book' }, { id: 's2', name: 'To read', countLabel: '0 books' }]);
});

describe('adding', () => {
  it('adds a shelf with a tidied name and clears the box', async () => {
    const { result } = await setup();
    await act(async () => { result.current.setNewName('  Poetry   books '); });
    await act(async () => { result.current.addShelf(); });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'create', id: expect.stringMatching(/^shelf-/), name: 'Poetry books' });
    expect(result.current.newName).toBe('');
    expect(result.current.newError).toBeNull();
  });
  it('shows a message for an empty or repeated name, and clears it when typing again', async () => {
    const { result } = await setup();
    await act(async () => { result.current.addShelf(); });
    expect(result.current.newError).toBe('Give the shelf a name.');
    await act(async () => { result.current.setNewName('TAMIL'); });
    expect(result.current.newError).toBeNull();
    await act(async () => { result.current.addShelf(); });
    expect(result.current.newError).toBe('You already have a shelf with that name.');
    expect(mockDispatch).not.toHaveBeenCalled();
  });
});

describe('renaming', () => {
  it('starts with the current name and saves the new one', async () => {
    const { result } = await setup();
    await act(async () => { result.current.startRename('s1'); });
    expect(result.current.editingId).toBe('s1');
    expect(result.current.editName).toBe('Tamil');
    await act(async () => { result.current.setEditName('Tamil books'); });
    await act(async () => { result.current.saveRename(); });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'rename', id: 's1', name: 'Tamil books' });
    expect(result.current.editingId).toBeNull();
  });
  it('lets a shelf keep its own name but not take another\'s', async () => {
    const { result } = await setup();
    await act(async () => { result.current.startRename('s1'); });
    await act(async () => { result.current.saveRename(); }); // unchanged name
    expect(result.current.editError).toBeNull();
    await act(async () => { result.current.startRename('s1'); });
    await act(async () => { result.current.setEditName('to read'); });
    await act(async () => { result.current.saveRename(); });
    expect(result.current.editError).toBe('You already have a shelf with that name.');
    expect(result.current.editingId).toBe('s1'); // stays open to fix it
  });
  it('can be cancelled', async () => {
    const { result } = await setup();
    await act(async () => { result.current.startRename('s2'); });
    await act(async () => { result.current.cancelRename(); });
    expect(result.current.editingId).toBeNull();
    expect(mockDispatch).not.toHaveBeenCalled();
  });
});

describe('deleting', () => {
  it('asks first, then deletes', async () => {
    const { result } = await setup();
    await act(async () => { result.current.askDelete('s1'); });
    expect(result.current.deletingId).toBe('s1');
    expect(result.current.deletingName).toBe('Tamil');
    expect(mockDispatch).not.toHaveBeenCalled();
    await act(async () => { result.current.confirmDelete(); });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'delete', id: 's1' });
    expect(result.current.deletingId).toBeNull();
  });
  it('keeps the shelf when cancelled', async () => {
    const { result } = await setup();
    await act(async () => { result.current.askDelete('s1'); });
    await act(async () => { result.current.cancelDelete(); });
    expect(mockDispatch).not.toHaveBeenCalled();
    expect(result.current.deletingId).toBeNull();
  });
  it('closes a rename when a delete is asked for, and the other way round', async () => {
    const { result } = await setup();
    await act(async () => { result.current.startRename('s1'); });
    await act(async () => { result.current.askDelete('s2'); });
    expect(result.current.editingId).toBeNull();
    await act(async () => { result.current.startRename('s1'); });
    expect(result.current.deletingId).toBeNull();
  });
});

it('closes by going back', async () => {
  (await setup()).result.current.close();
  expect(nav.goBack).toHaveBeenCalled();
});
