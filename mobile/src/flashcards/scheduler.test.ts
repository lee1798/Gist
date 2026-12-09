import {
  addDays,
  Card,
  cardStatus,
  formatInterval,
  isDue,
  MAX_EASE,
  MIN_EASE,
  newCard,
  nextReview,
  previewIntervals,
  Rating,
  START_EASE,
} from './scheduler';

const TODAY = '2026-12-05';
const base = { word: 'regret', translation: 'வருத்தம்', meaning: 'A feeling of sadness.' };
const fresh = () => newCard(base, TODAY);
const withHistory = (over: Partial<Card>): Card => ({ ...fresh(), ...over });

describe('addDays', () => {
  it('adds days inside a month', () => expect(addDays('2026-12-05', 3)).toBe('2026-12-08'));
  it('rolls over the month and year', () => expect(addDays('2026-12-30', 5)).toBe('2027-01-04'));
  it('handles leap years', () => expect(addDays('2028-02-28', 1)).toBe('2028-02-29'));
  it('goes backwards', () => expect(addDays('2026-12-01', -1)).toBe('2026-11-30'));
});

describe('newCard', () => {
  it('starts with default ease, no interval, and is due today', () => {
    const c = fresh();
    expect(c.easeFactor).toBe(START_EASE);
    expect(c.intervalDays).toBe(0);
    expect(c.repetitions).toBe(0);
    expect(c.dueDate).toBe(TODAY);
    expect(isDue(c, TODAY)).toBe(true);
    expect(cardStatus(c)).toBe('new');
  });
});

describe('nextReview', () => {
  it('again resets repetitions, sets 1 day and lowers ease', () => {
    const c = nextReview(withHistory({ repetitions: 4, intervalDays: 20 }), 'again', TODAY);
    expect(c.repetitions).toBe(0);
    expect(c.intervalDays).toBe(1);
    expect(c.easeFactor).toBe(2.3);
    expect(c.dueDate).toBe('2026-12-06');
  });

  it('good on a new card gives 1 day, then 3 days, then grows by the ease factor', () => {
    const first = nextReview(fresh(), 'good', TODAY);
    expect(first.intervalDays).toBe(1);
    const second = nextReview(first, 'good', addDays(TODAY, 1));
    expect(second.intervalDays).toBe(3);
    const third = nextReview(second, 'good', addDays(TODAY, 4));
    expect(third.intervalDays).toBe(Math.round(3 * START_EASE));
    expect(third.repetitions).toBe(3);
    expect(third.easeFactor).toBe(START_EASE);
  });

  it('hard grows slowly and lowers ease a little', () => {
    const c = nextReview(withHistory({ repetitions: 2, intervalDays: 10 }), 'hard', TODAY);
    expect(c.intervalDays).toBe(12);
    expect(c.easeFactor).toBe(2.35);
  });

  it('easy gives a longer interval than good and raises ease', () => {
    const card = withHistory({ repetitions: 2, intervalDays: 10 });
    const good = nextReview(card, 'good', TODAY);
    const easy = nextReview(card, 'easy', TODAY);
    expect(easy.intervalDays).toBeGreaterThan(good.intervalDays);
    expect(easy.easeFactor).toBe(2.65);
  });

  it('never lets ease go below the minimum', () => {
    let c = withHistory({ easeFactor: 1.35 });
    for (let i = 0; i < 5; i++) c = nextReview(c, 'again', TODAY);
    expect(c.easeFactor).toBe(MIN_EASE);
  });

  it('never lets ease go above the maximum', () => {
    let c = withHistory({ easeFactor: 2.95 });
    for (let i = 0; i < 5; i++) c = nextReview(c, 'easy', TODAY);
    expect(c.easeFactor).toBe(MAX_EASE);
  });

  it('intervals never go backwards from again to easy', () => {
    const cases: Partial<Card>[] = [
      {},
      { repetitions: 1, intervalDays: 1 },
      { repetitions: 2, intervalDays: 3 },
      { repetitions: 5, intervalDays: 40, easeFactor: 1.8 },
    ];
    cases.forEach((over) => {
      const c = withHistory(over);
      const days = (['again', 'hard', 'good', 'easy'] as Rating[]).map((r) => nextReview(c, r, TODAY).intervalDays);
      expect(days[0]).toBeLessThanOrEqual(days[1]);
      expect(days[1]).toBeLessThanOrEqual(days[2]);
      expect(days[2]).toBeLessThan(days[3]);
    });
  });

  it('does not change the original card', () => {
    const c = fresh();
    const copy = { ...c };
    nextReview(c, 'good', TODAY);
    expect(c).toEqual(copy);
  });

  it('sets updatedAt to today', () => {
    expect(nextReview(fresh(), 'good', '2026-12-09').updatedAt).toBe('2026-12-09');
  });
});

describe('isDue and cardStatus', () => {
  it('is due on the due date and after, not before', () => {
    const c = withHistory({ dueDate: '2026-12-10' });
    expect(isDue(c, '2026-12-09')).toBe(false);
    expect(isDue(c, '2026-12-10')).toBe(true);
    expect(isDue(c, '2026-12-11')).toBe(true);
  });

  it('classifies new, learning and known cards', () => {
    expect(cardStatus(fresh())).toBe('new');
    expect(cardStatus(withHistory({ repetitions: 1, intervalDays: 3 }))).toBe('learning');
    expect(cardStatus(withHistory({ repetitions: 0, intervalDays: 1 }))).toBe('learning');
    expect(cardStatus(withHistory({ repetitions: 6, intervalDays: 25 }))).toBe('known');
  });
});

describe('formatInterval and previewIntervals', () => {
  it('formats days, weeks and months', () => {
    expect(formatInterval(1)).toBe('1 day');
    expect(formatInterval(4)).toBe('4 days');
    expect(formatInterval(14)).toBe('2 weeks');
    expect(formatInterval(90)).toBe('3 months');
  });

  it('previews the button labels for a card', () => {
    const p = previewIntervals(withHistory({ repetitions: 2, intervalDays: 3 }));
    expect(p.again).toBe('1 day');
    expect(p.good).toBe('8 days');
  });
});
