import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { LibraryTab } from './LibraryTab';
import { ThemeProvider } from '../theme';

// The presenter, navigation and sheets are faked: this tests that the tab draws the presenter's state and calls its handlers.
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../components/ShelfSheet', () => ({ ShelfSheet: () => null }));
jest.mock('../components/BookShelvesSheet', () => ({ BookShelvesSheet: () => null }));
jest.mock('../components/SortSheet', () => ({ SortSheet: () => null }));
jest.mock('../components/BookSheets', () => ({ AddBookSheet: () => null, BookOptionsSheet: () => null }));
let mockModel: Record<string, unknown>;
jest.mock('../presenters/useLibraryPresenter', () => ({ useLibraryPresenter: () => mockModel }));

const fn = () => jest.fn();
const base = () => ({
  books: [{ id: 'a', title: 'Tea', author: 'A', progress: 0.5, coverColor: '#000', filePath: 'f', lastReadAt: '2026-12-01' }],
  total: 1, view: { sort: 'recent', filter: 'all', shelf: null }, counts: { all: 1, reading: 1, unread: 0, finished: 0 }, sortOpen: false, openSort: fn(), closeSort: fn(), chooseSort: fn(), setFilter: fn(), resetView: fn(),
  shelfName: undefined, shelfOptions: [], shelfSheetOpen: false, openShelfSheet: fn(), closeShelfSheet: fn(), chooseShelf: fn(), manageShelves: fn(), shelvesFor: null, bookShelfChoices: [], toggleBookShelf: fn(), createShelfForBook: fn(), closeBookShelves: fn(), shelvesFromOptions: fn(),
  banner: null, notice: null, importing: false, importStep: 1, addOpen: false, optionsFor: null, syncFailureShowing: false,
  openBook: fn(), openAddSheet: fn(), closeAddSheet: fn(), importFromSheet: fn(), scanFromSheet: fn(), browseFromSheet: fn(), openSearch: fn(), openScan: fn(),
  showOptions: fn(), closeOptions: fn(), markFinished: fn(), removeBook: fn(), cancelImport: fn(), retrySync: fn(),
});
const show = async () => render(<ThemeProvider><LibraryTab /></ThemeProvider>);

it('shows the library and passes taps to the presenter', async () => {
  const m = base();
  mockModel = m;
  await show();
  await fireEvent.press(screen.getByLabelText('Continue reading Tea'));
  await fireEvent.press(screen.getByLabelText('Add book'));
  await fireEvent.press(screen.getByLabelText('Search books'));
  expect(m.openBook).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
  expect(m.openAddSheet).toHaveBeenCalled();
  expect(m.openSearch).toHaveBeenCalled();
});

it('shows a message bar only when there is a notice', async () => {
  mockModel = { ...base(), notice: 'Added “Tea”' };
  await show();
  expect(screen.getByText('Added “Tea”')).toBeTruthy();
});

it('shows the sync failure bar with a working Retry', async () => {
  const m = { ...base(), syncFailureShowing: true };
  mockModel = m;
  await show();
  expect(screen.getByText('Sync failed. Your words are safe on this phone.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Retry'));
  expect(m.retrySync).toHaveBeenCalled();
});

it('covers the list with the import progress and lets the person cancel', async () => {
  const m = { ...base(), importing: true, importStep: 2 };
  mockModel = m;
  await show();
  await fireEvent.press(screen.getByText('Cancel'));
  expect(m.cancelImport).toHaveBeenCalled();
});

it('shows no progress or bars in the normal state', async () => {
  mockModel = base();
  await show();
  expect(screen.queryByText('Cancel')).toBeNull();
  expect(screen.queryByText('Retry')).toBeNull();
});

it('connects the filter chips and the sort button to the presenter', async () => {
  const m = base();
  mockModel = m;
  await show();
  await fireEvent.press(screen.getByLabelText('Finished, 0 books'));
  await fireEvent.press(screen.getByLabelText('Sort books, now by last read'));
  expect(m.setFilter).toHaveBeenCalledWith('finished');
  expect(m.openSort).toHaveBeenCalled();
});

it('offers to show all books when the filter hides everything', async () => {
  const m = { ...base(), books: [], total: 1, view: { sort: 'recent', filter: 'finished', shelf: null } };
  mockModel = m;
  await show();
  expect(screen.getByText('No finished books yet.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Show all books'));
  expect(m.resetView).toHaveBeenCalled();
});

it('opens the shelf chooser from the Shelves button', async () => {
  const m = base();
  mockModel = m;
  await show();
  await fireEvent.press(screen.getByLabelText('Shelves, showing all books'));
  expect(m.openShelfSheet).toHaveBeenCalled();
});

it('shows the shelf name on the button and in an empty shelf message', async () => {
  mockModel = { ...base(), books: [], total: 1, shelfName: 'Tamil', view: { sort: 'recent', filter: 'all', shelf: 's1' } };
  await show();
  expect(screen.getByLabelText('Shelves, showing Tamil')).toBeTruthy();
  expect(screen.getByText(/“Tamil” has no books yet/)).toBeTruthy();
});
