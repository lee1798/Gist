import { dueCards, deckStats, emptyState, flashReducer, recentCards, streak } from './reducer';
import { addDays, CardInput } from './scheduler';

const TODAY = '2026-12-05';
const input = (word: string): CardInput => ({ word, translation: 'x', meaning: 'm' });
const add = (s: ReturnType<typeof flashReducer>, word: string, day = TODAY) =>
  flashReducer(s, { type: 'add', input: input(word), today: day });

describe('flashReducer', () => {
  it('adds a card', () => {
    const s = add(emptyState, 'regret');
    expect(s.cards).toHaveLength(1);
    expect(s.cards[0].word).toBe('regret');
  });

  it('ignores the same word saved twice, in any letter case', () => {
    let s = add(emptyState, 'regret');
    s = add(s, 'Regret');
    expect(s.cards).toHaveLength(1);
  });

  it('review updates the card and records the day', () => {
    let s = add(emptyState, 'regret');
    const id = s.cards[0].id;
    s = flashReducer(s, { type: 'review', id, rating: 'good', today: TODAY });
    expect(s.cards[0].intervalDays).toBe(1);
    expect(s.cards[0].dueDate).toBe(addDays(TODAY, 1));
    expect(s.reviewDates).toEqual([TODAY]);
  });

  it('records a review day only once per day', () => {
    let s = add(add(emptyState, 'regret'), 'harbour');
    s.cards.forEach((c) => {
      s = flashReducer(s, { type: 'review', id: c.id, rating: 'good', today: TODAY });
    });
    expect(s.reviewDates).toEqual([TODAY]);
  });

  it('ignores a review for an unknown card', () => {
    const s = add(emptyState, 'regret');
    expect(flashReducer(s, { type: 'review', id: 'nope', rating: 'good', today: TODAY })).toBe(s);
  });

  it('removes a card', () => {
    const s = add(emptyState, 'regret');
    expect(flashReducer(s, { type: 'remove', id: s.cards[0].id }).cards).toHaveLength(0);
  });
});

describe('dueCards', () => {
  it('returns only due cards, earliest due date first', () => {
    let s = add(add(add(emptyState, 'a', '2026-12-03'), 'b', '2026-12-01'), 'c', '2026-12-06');
    expect(dueCards(s, TODAY).map((c) => c.word)).toEqual(['b', 'a']);
    s = flashReducer(s, { type: 'review', id: s.cards.find((c) => c.word === 'b')!.id, rating: 'good', today: TODAY });
    expect(dueCards(s, TODAY).map((c) => c.word)).toEqual(['a']);
  });
});

describe('deckStats', () => {
  it('counts new, learning and known cards and what is due', () => {
    let s = add(add(emptyState, 'a'), 'b');
    s = flashReducer(s, { type: 'review', id: s.cards[0].id, rating: 'good', today: TODAY });
    const stats = deckStats(s, TODAY);
    expect(stats).toMatchObject({ new: 1, learning: 1, known: 0, total: 2, due: 1 });
  });
});

describe('streak', () => {
  it('is 0 with no reviews', () => expect(streak([], TODAY)).toBe(0));
  it('counts consecutive days ending today', () => {
    expect(streak(['2026-12-03', '2026-12-04', '2026-12-05'], TODAY)).toBe(3);
  });
  it('keeps the streak alive until the end of today', () => {
    expect(streak(['2026-12-03', '2026-12-04'], TODAY)).toBe(2);
  });
  it('breaks after a missed day', () => {
    expect(streak(['2026-12-01', '2026-12-02', '2026-12-04'], TODAY)).toBe(1);
    expect(streak(['2026-12-01', '2026-12-02'], TODAY)).toBe(0);
  });
});

describe('recentCards', () => {
  it('returns the newest cards first, limited', () => {
    let s = add(emptyState, 'a', '2026-12-01');
    s = add(s, 'b', '2026-12-02');
    s = add(s, 'c', '2026-12-03');
    expect(recentCards(s, 2).map((c) => c.word)).toEqual(['c', 'b']);
  });
});
