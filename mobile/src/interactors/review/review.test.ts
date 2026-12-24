import type { Card } from '../../flashcards/scheduler';
import { cardLabel, currentCard, isFinished, progressFraction, ratingEffect, ratingLabel, ratings, startQueue } from './session';
import { reviewSummary } from './summary';

const card = (id: string): Card => ({ id, word: `w${id}`, translation: 't', meaning: 'm', easeFactor: 2.5, intervalDays: 1, repetitions: 1, dueDate: '2026-12-15', createdAt: '2026-12-01', updatedAt: '2026-12-01' });

describe('the queue', () => {
  it('takes the due cards in order and keeps only their ids', () => {
    expect(startQueue([card('b'), card('a')])).toEqual(['b', 'a']);
    expect(startQueue([])).toEqual([]);
  });
  it('finds the current card by position', () => {
    const cards = [card('a'), card('b'), card('c')];
    expect(currentCard(cards, ['c', 'a'], 0)?.id).toBe('c');
    expect(currentCard(cards, ['c', 'a'], 1)?.id).toBe('a');
  });
  it('has no card past the end or when the card was deleted', () => {
    expect(currentCard([card('a')], ['a'], 1)).toBeUndefined();
    expect(currentCard([], ['a'], 0)).toBeUndefined();
  });
  it('is finished past the end, or when the card is gone', () => {
    expect(isFinished(['a'], 0, card('a'))).toBe(false);
    expect(isFinished(['a'], 1, card('a'))).toBe(true);
    expect(isFinished(['a'], 0, undefined)).toBe(true);
    expect(isFinished([], 0, undefined)).toBe(true);
  });
  it('measures progress without dividing by zero', () => {
    expect(progressFraction(0, 4)).toBe(0);
    expect(progressFraction(1, 4)).toBe(0.25);
    expect(progressFraction(0, 0)).toBe(0);
  });
});

describe('rating a card', () => {
  it.each([
    ['again', false, 'warn'],
    ['hard', false, 'select'],
    ['good', true, 'select'],
    ['easy', true, 'select'],
  ] as const)('%s: remembered %s, haptic %s', (rating, remembered, haptic) => {
    expect(ratingEffect(rating)).toEqual({ remembered, haptic });
  });
  it('offers the four ratings in order', () => {
    expect(ratings.map((r) => r.key)).toEqual(['again', 'hard', 'good', 'easy']);
    expect(ratings.map((r) => r.label)).toEqual(['Again', 'Hard', 'Good', 'Easy']);
  });
});

describe('labels', () => {
  it('describes the card before and after the answer', () => {
    expect(cardLabel('harbour', false)).toBe('harbour. Tap to show the answer');
    expect(cardLabel('harbour', true)).toBe('harbour, answer shown');
  });
  it('says when the next review comes', () => expect(ratingLabel('Good', '4d')).toBe('Good, next review in 4d'));
});

describe('reviewSummary', () => {
  it('says nothing was due when nothing was reviewed', () => {
    expect(reviewSummary({ reviewed: 0, remembered: 0, streakDays: 3 })).toEqual({ title: 'Nothing to review', message: 'No words are due right now. Come back tomorrow.', stats: [] });
  });
  it('uses the singular for one word and one day', () => {
    const s = reviewSummary({ reviewed: 1, remembered: 1, streakDays: 1 });
    expect(s.message).toBe('You reviewed 1 word. Your next review is tomorrow.');
    expect(s.stats).toEqual([{ label: 'Reviewed', value: '1' }, { label: 'Remembered', value: '1' }, { label: 'Streak', value: '1 day' }]);
  });
  it('uses the plural otherwise, including a zero-day streak', () => {
    const s = reviewSummary({ reviewed: 12, remembered: 9, streakDays: 0 });
    expect(s.title).toBe('All done for today');
    expect(s.message).toBe('You reviewed 12 words. Your next review is tomorrow.');
    expect(s.stats[2]).toEqual({ label: 'Streak', value: '0 days' });
    expect(reviewSummary({ reviewed: 2, remembered: 0, streakDays: 7 }).stats[2].value).toBe('7 days');
  });
});
