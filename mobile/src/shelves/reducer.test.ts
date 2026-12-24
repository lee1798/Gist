import { emptyShelves, shelvesReducer } from './reducer';

const withTwo = () => shelvesReducer(shelvesReducer(emptyShelves, { type: 'create', id: 's1', name: 'Tamil' }), { type: 'create', id: 's2', name: 'To read' });

it('creates shelves in order, and ignores a repeated id', () => {
  const s = withTwo();
  expect(s.shelves.map((x) => x.name)).toEqual(['Tamil', 'To read']);
  expect(shelvesReducer(s, { type: 'create', id: 's1', name: 'Other' })).toBe(s);
});

it('renames and deletes a shelf without touching others', () => {
  let s = shelvesReducer(withTwo(), { type: 'rename', id: 's1', name: 'Tamil books' });
  expect(s.shelves.map((x) => x.name)).toEqual(['Tamil books', 'To read']);
  s = shelvesReducer(s, { type: 'delete', id: 's2' });
  expect(s.shelves.map((x) => x.id)).toEqual(['s1']);
});

it('puts a book on a shelf and takes it off again, keeping the order added', () => {
  let s = shelvesReducer(withTwo(), { type: 'toggleBook', shelfId: 's1', bookId: 'b1' });
  s = shelvesReducer(s, { type: 'toggleBook', shelfId: 's1', bookId: 'b2' });
  s = shelvesReducer(s, { type: 'toggleBook', shelfId: 's2', bookId: 'b1' });
  expect(s.shelves[0].bookIds).toEqual(['b1', 'b2']);
  expect(s.shelves[1].bookIds).toEqual(['b1']); // one book on two shelves
  s = shelvesReducer(s, { type: 'toggleBook', shelfId: 's1', bookId: 'b1' });
  expect(s.shelves[0].bookIds).toEqual(['b2']);
});

it('ignores a toggle for a shelf that does not exist', () => {
  const s = withTwo();
  expect(shelvesReducer(s, { type: 'toggleBook', shelfId: 'nope', bookId: 'b1' })).toEqual(s);
});

it('takes a removed book off every shelf, and returns the same state when it was on none', () => {
  let s = shelvesReducer(withTwo(), { type: 'toggleBook', shelfId: 's1', bookId: 'b1' });
  s = shelvesReducer(s, { type: 'toggleBook', shelfId: 's2', bookId: 'b1' });
  s = shelvesReducer(s, { type: 'toggleBook', shelfId: 's2', bookId: 'b2' });
  const after = shelvesReducer(s, { type: 'removeBook', bookId: 'b1' });
  expect(after.shelves.map((x) => x.bookIds)).toEqual([[], ['b2']]);
  expect(shelvesReducer(after, { type: 'removeBook', bookId: 'b1' })).toBe(after);
});

it('replaces everything', () => {
  expect(shelvesReducer(withTwo(), { type: 'replace', state: emptyShelves })).toBe(emptyShelves);
});
