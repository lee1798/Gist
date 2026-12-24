import React from 'react';
import { Animated } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ReviewScreen } from './ReviewScreen';
import { ThemeProvider } from '../theme';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockModel: Record<string, unknown>;
jest.mock('../presenters/useReviewPresenter', () => ({ useReviewPresenter: () => mockModel }));

const fn = () => jest.fn();
const card = { id: 'a', word: 'harbour', translation: 'துறைமுகம்', meaning: 'a place for ships', book: 'The Quiet Harbour' };
const preview = { again: '1m', hard: '2d', good: '4d', easy: '7d' };
const base = () => ({
  finished: false, card, revealed: false, position: 2, total: 5, progress: 0.2, preview,
  summary: { title: 'All done for today', message: 'You reviewed 5 words. Your next review is tomorrow.', stats: [{ label: 'Reviewed', value: '5' }, { label: 'Remembered', value: '4' }, { label: 'Streak', value: '3 days' }] },
  canReviewAgain: false, flip: new Animated.Value(1), reveal: fn(), rate: fn(), restart: fn(), close: fn(),
});
const props = { navigation: {} } as React.ComponentProps<typeof ReviewScreen>;
const show = async () => render(<ThemeProvider><ReviewScreen {...props} /></ThemeProvider>);

describe('a card', () => {
  it('shows the English word, the position, and hides the answer', async () => {
    mockModel = base();
    await show();
    expect(screen.getByText('harbour')).toBeTruthy();
    expect(screen.getByText('2 / 5')).toBeTruthy();
    expect(screen.queryByText('துறைமுகம்')).toBeNull();
    expect(screen.getByLabelText('harbour. Tap to show the answer')).toBeTruthy();
  });

  it('reveals from the card and from the Show answer button', async () => {
    const m = base();
    mockModel = m;
    await show();
    await fireEvent.press(screen.getByLabelText('harbour. Tap to show the answer'));
    await fireEvent.press(screen.getByText('Show answer'));
    expect(m.reveal).toHaveBeenCalledTimes(2);
  });

  it('shows the Tamil, meaning and book once revealed, with four rating buttons', async () => {
    const m = { ...base(), revealed: true };
    mockModel = m;
    await show();
    expect(screen.getByText('துறைமுகம்')).toBeTruthy();
    expect(screen.getByText('a place for ships')).toBeTruthy();
    expect(screen.getByText('From The Quiet Harbour')).toBeTruthy();
    expect(screen.queryByText('Show answer')).toBeNull();
    for (const [name, interval] of [['Again', '1m'], ['Hard', '2d'], ['Good', '4d'], ['Easy', '7d']]) {
      expect(screen.getByLabelText(`${name}, next review in ${interval}`)).toBeTruthy();
    }
    await fireEvent.press(screen.getByLabelText('Good, next review in 4d'));
    await fireEvent.press(screen.getByLabelText('Again, next review in 1m'));
    expect(m.rate).toHaveBeenNthCalledWith(1, 'good');
    expect(m.rate).toHaveBeenNthCalledWith(2, 'again');
  });

  it('leaves out "From" for a card with no book', async () => {
    mockModel = { ...base(), revealed: true, card: { ...card, book: undefined } };
    await show();
    expect(screen.queryByText(/^From /)).toBeNull();
  });

  it('closes from the close button', async () => {
    const m = base();
    mockModel = m;
    await show();
    await fireEvent.press(screen.getByLabelText('Close review'));
    expect(m.close).toHaveBeenCalled();
  });
});

describe('the end of a review', () => {
  it('shows the summary and its three numbers', async () => {
    mockModel = { ...base(), finished: true, card: undefined };
    await show();
    expect(screen.getByText('All done for today')).toBeTruthy();
    expect(screen.getByText('You reviewed 5 words. Your next review is tomorrow.')).toBeTruthy();
    for (const t of ['Reviewed', 'Remembered', 'Streak', '5', '4', '3 days']) expect(screen.getByText(t)).toBeTruthy();
  });

  it('has Back to cards, and Review again only when more are due', async () => {
    const m = { ...base(), finished: true, card: undefined, canReviewAgain: true };
    mockModel = m;
    const first = await show();
    await fireEvent.press(screen.getByText('Back to cards'));
    await fireEvent.press(screen.getByText('Review again'));
    expect(m.close).toHaveBeenCalled();
    expect(m.restart).toHaveBeenCalled();
    await first.unmount();
    mockModel = { ...base(), finished: true, card: undefined, canReviewAgain: false };
    await show();
    expect(screen.queryByText('Review again')).toBeNull();
  });

  it('shows no numbers when there was nothing to review', async () => {
    mockModel = { ...base(), finished: true, card: undefined, summary: { title: 'Nothing to review', message: 'No words are due right now. Come back tomorrow.', stats: [] } };
    await show();
    expect(screen.getByText('Nothing to review')).toBeTruthy();
    expect(screen.queryByText('Reviewed')).toBeNull();
  });
});
