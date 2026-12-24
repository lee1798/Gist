import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { QuotesScreen } from './QuotesScreen';
import { ThemeProvider } from '../theme';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockModel: Record<string, unknown>;
jest.mock('../presenters/useQuotesPresenter', () => ({ useQuotesPresenter: () => mockModel }));

const fn = () => jest.fn();
const q = (id: string, o: object = {}) => ({ id, bookId: 'a', bookTitle: 'Tea', bookAuthor: 'A', text: `quote ${id}`, color: '#F9B4CC', createdAt: '2026-12-01', locationKey: 'k', canOpen: true, ...o });
const base = () => ({
  quotes: [q('1'), q('2', { note: 'my note' })], hasQuotes: true, countLabel: '2 quotes', bookChips: [{ bookId: 'a', title: 'Tea', count: 1 }, { bookId: 'b', title: 'Rain', count: 1 }],
  query: '', bookId: null, notice: null, setQuery: fn(), chooseBook: fn(), clearFilters: fn(), open: fn(), copy: fn(), share: fn(), exportText: fn(), close: fn(),
});
const props = { navigation: {} } as React.ComponentProps<typeof QuotesScreen>;
const show = async () => render(<ThemeProvider><QuotesScreen {...props} /></ThemeProvider>);

it('shows an invitation when there are no highlights yet', async () => {
  mockModel = { ...base(), hasQuotes: false, quotes: [] };
  await show();
  expect(screen.getByText('No quotes yet')).toBeTruthy();
  expect(screen.queryByLabelText('Search quotes')).toBeNull();
});

it('shows each quote with its note and source, and the count', async () => {
  mockModel = base();
  await show();
  expect(screen.getByText('quote 1')).toBeTruthy();
  expect(screen.getByText('Note: my note')).toBeTruthy();
  expect(screen.getAllByText('Tea · 2026-12-01')).toHaveLength(2);
  expect(screen.getByText('2 quotes')).toBeTruthy();
});

it('passes the search text and book choice to the presenter', async () => {
  const m = base();
  mockModel = m;
  await show();
  await fireEvent.changeText(screen.getByLabelText('Search quotes'), 'harbour');
  await fireEvent.press(screen.getByLabelText('Rain 1'));
  expect(m.setQuery).toHaveBeenCalledWith('harbour');
  expect(m.chooseBook).toHaveBeenCalledWith('b');
});

it('shows book chips only when there is more than one book', async () => {
  mockModel = { ...base(), bookChips: [{ bookId: 'a', title: 'Tea', count: 2 }] };
  await show();
  expect(screen.queryByLabelText('Tea 2')).toBeNull();
});

it('opens, copies and shares the right quote, and exports', async () => {
  const m = base();
  mockModel = m;
  await show();
  await fireEvent.press(screen.getByLabelText('Quote from Tea: quote 1'));
  await fireEvent.press(screen.getAllByLabelText('Copy quote')[1]);
  await fireEvent.press(screen.getAllByLabelText('Share quote')[0]);
  await fireEvent.press(screen.getByLabelText('Export quotes as text'));
  expect(m.open).toHaveBeenCalledWith(expect.objectContaining({ id: '1' }));
  expect(m.copy).toHaveBeenCalledWith(expect.objectContaining({ id: '2' }));
  expect(m.share).toHaveBeenCalledWith(expect.objectContaining({ id: '1' }));
  expect(m.exportText).toHaveBeenCalled();
});

it('says when nothing matches and clears the search', async () => {
  const m = { ...base(), quotes: [], countLabel: '0 of 2 quotes' };
  mockModel = m;
  await show();
  expect(screen.getByText('No quotes match.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Clear search'));
  expect(m.clearFilters).toHaveBeenCalled();
});

it('shows a short message bar', async () => {
  mockModel = { ...base(), notice: 'Copied' };
  await show();
  expect(screen.getByText('Copied')).toBeTruthy();
});
