import { getSearcher, publishSearch, registerSearcher, subscribeSearch } from './searchBridge';

describe('searchBridge', () => {
  it('finds the searcher a reader registered, and forgets it when removed', () => {
    const s = { start: jest.fn(), cancel: jest.fn() };
    const off = registerSearcher('b1', s);
    expect(getSearcher('b1')).toBe(s);
    off();
    expect(getSearcher('b1')).toBeUndefined();
  });
  it('an old reader cannot remove a newer one', () => {
    const a = { start: jest.fn(), cancel: jest.fn() };
    const b = { start: jest.fn(), cancel: jest.fn() };
    const offA = registerSearcher('b2', a);
    registerSearcher('b2', b);
    offA();
    expect(getSearcher('b2')).toBe(b);
  });
  it('sends events only to listeners of the same book, until they unsubscribe', () => {
    const one = jest.fn();
    const other = jest.fn();
    const off = subscribeSearch('b3', one);
    subscribeSearch('b4', other);
    publishSearch('b3', { type: 'done', id: 1, total: 2 });
    expect(one).toHaveBeenCalledWith({ type: 'done', id: 1, total: 2 });
    expect(other).not.toHaveBeenCalled();
    off();
    publishSearch('b3', { type: 'done', id: 2, total: 0 });
    expect(one).toHaveBeenCalledTimes(1);
  });
});
