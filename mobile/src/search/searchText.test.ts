import { filterByText, findMatches, splitMatches } from './searchText';

const paras = ['The lamps along the pier.', 'Everything came to regret.', 'No use in Regret now.'];

describe('findMatches', () => {
  it('finds paragraphs, ignoring letter case', () => {
    expect(findMatches(paras, 'regret').map((m) => m.paragraph)).toEqual([1, 2]);
  });
  it('returns nothing for a very short query', () => expect(findMatches(paras, 'r')).toEqual([]));
  it('returns nothing when nothing matches', () => expect(findMatches(paras, 'zebra')).toEqual([]));
});

describe('splitMatches', () => {
  it('marks every match', () => {
    expect(splitMatches('No use in Regret now, regret.', 'regret')).toEqual([
      { text: 'No use in ', match: false },
      { text: 'Regret', match: true },
      { text: ' now, ', match: false },
      { text: 'regret', match: true },
      { text: '.', match: false },
    ]);
  });
  it('returns the text as is for an empty query', () => expect(splitMatches('abc', '')).toEqual([{ text: 'abc', match: false }]));
});

describe('filterByText', () => {
  const items = [{ t: 'The Quiet Harbour', a: 'Nimali' }, { t: 'A Study in Rain', a: 'M. Silva' }];
  it('matches any field', () => {
    expect(filterByText(items, 'har', (i) => [i.t, i.a])).toHaveLength(1);
    expect(filterByText(items, 'silva', (i) => [i.t, i.a])).toHaveLength(1);
  });
  it('returns nothing for an empty query', () => expect(filterByText(items, '  ', (i) => [i.t])).toEqual([]));
});
