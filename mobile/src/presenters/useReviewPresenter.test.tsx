import { Animated } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { haptics } from '../ui/haptics';
import { useReviewPresenter } from './useReviewPresenter';

// Everything outside the presenter is faked, so this tests only the presenter's own behaviour.
const mockReview = jest.fn();
let mockCards: object[] = [];
let mockDue: object[] = [];
let mockStreak = 2;
let mockReduce = true;

jest.mock('../flashcards/FlashcardsProvider', () => ({ useFlashcards: () => ({ due: mockDue, state: { cards: mockCards }, review: mockReview, streakDays: mockStreak }) }));
jest.mock('../ui/haptics', () => ({ haptics: { tap: jest.fn(), warn: jest.fn(), select: jest.fn(), success: jest.fn() } }));
jest.mock('../ui/useReduceMotion', () => ({ useReduceMotion: () => mockReduce }));

const card = (id: string) => ({ id, word: `word-${id}`, translation: 'தமிழ்', meaning: 'm', easeFactor: 2.5, intervalDays: 1, repetitions: 1, dueDate: '2026-12-15', createdAt: '2026-12-01', updatedAt: '2026-12-01' });
const nav = { goBack: jest.fn() };
const setup = async () => renderHook(() => useReviewPresenter(nav));

beforeEach(() => {
  jest.clearAllMocks();
  mockCards = [card('a'), card('b'), card('c')];
  mockDue = mockCards;
  mockStreak = 2;
  mockReduce = true;
});

it('starts on the first due card, with the answer hidden', async () => {
  const { result } = await setup();
  expect(result.current.finished).toBe(false);
  expect(result.current.card?.id).toBe('a');
  expect(result.current.revealed).toBe(false);
  expect(result.current.position).toBe(1);
  expect(result.current.total).toBe(3);
  expect(result.current.progress).toBe(0);
  expect(Object.keys(result.current.preview!)).toEqual(['again', 'hard', 'good', 'easy']);
});

describe('revealing the answer', () => {
  it('shows it at once with reduced motion, with a tap buzz', async () => {
    const { result } = await setup();
    await act(async () => { result.current.reveal(); });
    expect(result.current.revealed).toBe(true);
    expect(haptics.tap).toHaveBeenCalledTimes(1);
  });

  it('does nothing when it is already shown', async () => {
    const { result } = await setup();
    await act(async () => { result.current.reveal(); });
    await act(async () => { result.current.reveal(); });
    expect(haptics.tap).toHaveBeenCalledTimes(1);
  });

  it('flips the card in two steps when motion is allowed', async () => {
    mockReduce = false;
    const starts: (() => void)[] = [];
    const timing = jest.spyOn(Animated, 'timing').mockImplementation(((_v: unknown, cfg: { toValue: number }) => ({
      start: (cb?: () => void) => starts.push(() => { cb?.(); void cfg; }),
    })) as never);
    const { result } = await setup();
    await act(async () => { result.current.reveal(); });
    expect(result.current.revealed).toBe(false); // still turning edge-on
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0][1]).toMatchObject({ toValue: 0 });
    await act(async () => { starts[0](); });
    expect(result.current.revealed).toBe(true);
    expect(timing).toHaveBeenCalledTimes(2);
    expect(timing.mock.calls[1][1]).toMatchObject({ toValue: 1 });
    timing.mockRestore();
  });
});

describe('rating', () => {
  it('saves the rating, moves on and hides the next answer', async () => {
    const { result } = await setup();
    await act(async () => { result.current.reveal(); });
    await act(async () => { result.current.rate('good'); });
    expect(mockReview).toHaveBeenCalledWith('a', 'good');
    expect(haptics.select).toHaveBeenCalled();
    expect(result.current.card?.id).toBe('b');
    expect(result.current.position).toBe(2);
    expect(result.current.revealed).toBe(false);
    expect(result.current.progress).toBeCloseTo(1 / 3);
  });

  it('buzzes a warning for Again', async () => {
    const { result } = await setup();
    await act(async () => { result.current.rate('again'); });
    expect(haptics.warn).toHaveBeenCalled();
    expect(haptics.select).not.toHaveBeenCalled();
  });

  it('keeps the queue fixed even though the due list shrinks as cards are rated', async () => {
    const { result } = await setup();
    mockDue = [card('b'), card('c')]; // what the app would report after card a is reviewed
    await act(async () => { result.current.rate('easy'); });
    expect(result.current.total).toBe(3);
    expect(result.current.card?.id).toBe('b');
  });

  it('does nothing when there is no card', async () => {
    mockDue = [];
    const { result } = await setup();
    await act(async () => { result.current.rate('good'); });
    expect(mockReview).not.toHaveBeenCalled();
  });
});

describe('finishing', () => {
  it('shows the summary with reviewed, remembered and streak', async () => {
    const { result } = await setup();
    await act(async () => { result.current.rate('good'); });
    await act(async () => { result.current.rate('again'); });
    await act(async () => { result.current.rate('easy'); });
    expect(result.current.finished).toBe(true);
    expect(result.current.card).toBeUndefined();
    expect(result.current.summary.title).toBe('All done for today');
    expect(result.current.summary.stats).toEqual([
      { label: 'Reviewed', value: '3' },
      { label: 'Remembered', value: '2' },
      { label: 'Streak', value: '2 days' },
    ]);
  });

  it('says there is nothing to review when nothing was due', async () => {
    mockDue = [];
    const { result } = await setup();
    expect(result.current.finished).toBe(true);
    expect(result.current.summary.title).toBe('Nothing to review');
    expect(result.current.canReviewAgain).toBe(false);
  });

  it('finishes if the card was deleted during the review', async () => {
    const { result, rerender } = await setup();
    mockCards = [card('b'), card('c')];
    await rerender({});
    expect(result.current.finished).toBe(true);
  });

  it('offers Review again only when more cards are due, and restarts from the current due list', async () => {
    const { result, rerender } = await setup();
    await act(async () => { result.current.rate('good'); });
    await act(async () => { result.current.rate('good'); });
    await act(async () => { result.current.rate('good'); });
    expect(result.current.finished).toBe(true);
    mockDue = [card('c')]; // the app reports a new due list after the reviews
    await rerender({});
    await act(async () => { result.current.restart(); });
    expect(result.current.finished).toBe(false);
    expect(result.current.total).toBe(1);
    expect(result.current.card?.id).toBe('c');
    expect(result.current.position).toBe(1);
    expect(result.current.revealed).toBe(false);
    await act(async () => { result.current.rate('hard'); });
    expect(result.current.summary.stats[1]).toEqual({ label: 'Remembered', value: '0' }); // the count started again
  });
});

it('closes by going back', async () => {
  const { result } = await setup();
  result.current.close();
  expect(nav.goBack).toHaveBeenCalled();
});
