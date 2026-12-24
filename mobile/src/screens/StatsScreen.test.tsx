import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { StatsScreen } from './StatsScreen';
import { ThemeProvider } from '../theme';
import { summarize } from '../interactors/stats/summary';
import { statsView } from '../interactors/stats/view';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockModel: Record<string, unknown>;
jest.mock('../presenters/useStatsPresenter', () => ({ useStatsPresenter: () => mockModel }));

const props = { navigation: {} } as React.ComponentProps<typeof StatsScreen>;
const show = async () => render(<ThemeProvider><StatsScreen {...props} /></ThemeProvider>);
const model = (days: { day: string; seconds: number; pages: number }[]) => ({ ...statsView(summarize(days, '2026-12-16')), close: jest.fn() });

it('invites the reader to read when there is nothing yet', async () => {
  mockModel = model([]);
  await show();
  expect(screen.getByText(/Open a book and read for a while/)).toBeTruthy();
  expect(screen.getByText('Read for a minute today to start a streak.')).toBeTruthy();
});

it('shows the streak, the three tiles and a bar for every day', async () => {
  mockModel = model([{ day: '2026-12-16', seconds: 600, pages: 8 }, { day: '2026-12-15', seconds: 120, pages: 2 }]);
  await show();
  expect(screen.getByLabelText(/Reading streak: 2 days/)).toBeTruthy();
  expect(screen.getByLabelText('Today: 10 min, 8 pages')).toBeTruthy();
  expect(screen.getByLabelText(/^Last 7 days: 12 min, 10 pages/)).toBeTruthy();
  expect(screen.getByLabelText(/^All time: 12 min, 10 pages\. Read on 2 days/)).toBeTruthy();
  expect(screen.getByLabelText('Wed: 10 min, 8 pages')).toBeTruthy();
  expect(screen.getByLabelText('Tue: 2 min, 2 pages')).toBeTruthy();
  expect(screen.getByLabelText('Thu: no reading')).toBeTruthy();
  expect(screen.queryByText(/Open a book and read for a while/)).toBeNull();
});

it('explains how time and streaks are counted', async () => {
  mockModel = model([]);
  await show();
  expect(screen.getByText(/up to two minutes between turns/)).toBeTruthy();
});
