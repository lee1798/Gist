import { defaultView } from '../interactors/library/view';
import { createLibraryViewStore } from './libraryViewStore';

it('starts from the given view, or the default', () => {
  expect(createLibraryViewStore().getState().view).toEqual(defaultView);
  expect(createLibraryViewStore({ sort: 'title', filter: 'finished', shelf: null }).getState().view).toEqual({ sort: 'title', filter: 'finished', shelf: null });
});

it('changes sort and filter independently', () => {
  const s = createLibraryViewStore();
  s.getState().setSort('author');
  expect(s.getState().view).toEqual({ sort: 'author', filter: 'all', shelf: null });
  s.getState().setFilter('reading');
  expect(s.getState().view).toEqual({ sort: 'author', filter: 'reading', shelf: null });
});

it('does not notify when nothing changes', () => {
  const s = createLibraryViewStore({ sort: 'title', filter: 'all', shelf: null });
  const seen = jest.fn();
  s.subscribe(seen);
  s.getState().setSort('title');
  s.getState().setFilter('all');
  expect(seen).not.toHaveBeenCalled();
  s.getState().setSort('progress');
  expect(seen).toHaveBeenCalledTimes(1);
});

it('resets to the default, and only notifies if it was different', () => {
  const s = createLibraryViewStore({ sort: 'title', filter: 'finished', shelf: null });
  const seen = jest.fn();
  s.subscribe(seen);
  s.getState().reset();
  expect(s.getState().view).toBe(defaultView);
  s.getState().reset();
  expect(seen).toHaveBeenCalledTimes(1);
});

it('keeps separate stores separate', () => {
  const a = createLibraryViewStore();
  const b = createLibraryViewStore();
  a.getState().setSort('title');
  expect(b.getState().view.sort).toBe('recent');
});

it('chooses a shelf, and does not notify when it is the same', () => {
  const s = createLibraryViewStore();
  const seen = jest.fn();
  s.subscribe(seen);
  s.getState().setShelf('s1');
  expect(s.getState().view.shelf).toBe('s1');
  s.getState().setShelf('s1');
  expect(seen).toHaveBeenCalledTimes(1);
  s.getState().setShelf(null);
  expect(s.getState().view.shelf).toBeNull();
});

it('reset also leaves the shelf', () => {
  const s = createLibraryViewStore({ sort: 'title', filter: 'finished', shelf: 's1' });
  s.getState().reset();
  expect(s.getState().view).toBe(defaultView);
});
