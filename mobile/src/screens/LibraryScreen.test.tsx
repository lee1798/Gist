import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { LibraryScreen } from './LibraryScreen';
import { ThemeProvider } from '../theme';
import type { Book } from '../data/sampleBooks';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const book = (id: string, o: Partial<Book> = {}): Book => ({ id, title: `Title ${id}`, author: `Author ${id}`, progress: 0.4, coverColor: '#7A2E8E', filePath: `file:///${id}.epub`, lastReadAt: '2026-12-01', ...o });
const show = async (props: React.ComponentProps<typeof LibraryScreen>) => render(<ThemeProvider><LibraryScreen {...props} /></ThemeProvider>);

describe('empty library', () => {
  it('invites the first book and calls the right actions', async () => {
    const onAddBook = jest.fn();
    const onScan = jest.fn();
    await show({ books: [], onAddBook, onScan });
    expect(screen.getByText('Your library is empty')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add your first book'));
    await fireEvent.press(screen.getByText('or scan a printed page'));
    expect(onAddBook).toHaveBeenCalledTimes(1);
    expect(onScan).toHaveBeenCalledTimes(1);
  });
  it('shows the banner when there is one', async () => {
    await show({ books: [], banner: 'You’re offline.' });
    expect(screen.getByText('You’re offline.')).toBeTruthy();
  });
});

describe('with books', () => {
  const books = [book('a', { lastReadAt: '2026-12-01' }), book('b', { lastReadAt: '2026-12-10', progress: 0.6 }), book('c', { progress: 0, lastReadAt: undefined })];

  it('shows the most recently read book under Continue reading, and the rest under All books', async () => {
    await show({ books });
    expect(screen.getByText('CONTINUE READING')).toBeTruthy();
    expect(screen.getByLabelText('Continue reading Title b')).toBeTruthy();
    expect(screen.getByText('60%')).toBeTruthy();
    expect(screen.getByText('All books')).toBeTruthy();
    expect(screen.getByLabelText(/^Title a by Author a/)).toBeTruthy();
    expect(screen.getByLabelText(/^Title c by Author c/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Title b by Author b/)).toBeNull(); // not listed twice
  });

  it('opens and long-presses the right book', async () => {
    const onOpenBook = jest.fn();
    const onBookLongPress = jest.fn();
    await show({ books, onOpenBook, onBookLongPress });
    await fireEvent.press(screen.getByLabelText('Continue reading Title b'));
    expect(onOpenBook).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'b' }));
    await fireEvent(screen.getByLabelText('Continue reading Title b'), 'longPress');
    expect(onBookLongPress).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'b' }));
    await fireEvent.press(screen.getByLabelText(/^Title a by Author a/));
    expect(onOpenBook).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a' }));
  });

  it('has working Search and Add buttons', async () => {
    const onSearch = jest.fn();
    const onAddBook = jest.fn();
    await show({ books, onSearch, onAddBook });
    await fireEvent.press(screen.getByLabelText('Search books'));
    await fireEvent.press(screen.getByLabelText('Add book'));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onAddBook).toHaveBeenCalledTimes(1);
  });

  it('has no Continue reading card when nothing has been started', async () => {
    await show({ books: [book('a', { progress: 0 })] });
    expect(screen.queryByText('CONTINUE READING')).toBeNull();
    expect(screen.queryByText('All books')).toBeTruthy();
  });

  it('does not offer a book from another phone as the one to continue', async () => {
    await show({ books: [book('a', { filePath: undefined, fileHash: 'h', lastReadAt: '2026-12-20' }), book('b')] });
    expect(screen.getByLabelText('Continue reading Title b')).toBeTruthy();
    expect(screen.getByLabelText(/^Title a by Author a.*not on this phone/)).toBeTruthy();
  });

  it('shows the banner above the list', async () => {
    await show({ books, banner: 'You’re offline.' });
    expect(screen.getByText('You’re offline.')).toBeTruthy();
  });
});

describe('sort and filter', () => {
  const books = [book('a', { progress: 0.4 }), book('b', { progress: 1 }), book('c', { progress: 0 })];
  const counts = { all: 3, reading: 1, unread: 1, finished: 1 };

  it('shows a chip per filter with its count, the chosen one selected', async () => {
    await show({ books, counts, view: { sort: 'recent', filter: 'all', shelf: null } });
    expect(screen.getByLabelText('All, 3 books').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('Reading, 1 book').props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.getByLabelText('Not started, 1 book')).toBeTruthy();
    expect(screen.getByLabelText('Finished, 1 book')).toBeTruthy();
  });

  it('reports a chosen filter and opens the sort sheet', async () => {
    const onFilter = jest.fn();
    const onOpenSort = jest.fn();
    await show({ books, counts, onFilter, onOpenSort });
    await fireEvent.press(screen.getByLabelText('Reading, 1 book'));
    await fireEvent.press(screen.getByLabelText('Sort books, now by last read'));
    expect(onFilter).toHaveBeenCalledWith('reading');
    expect(onOpenSort).toHaveBeenCalled();
  });

  it('names the current sort on the button', async () => {
    await show({ books, view: { sort: 'author', filter: 'all', shelf: null } });
    expect(screen.getByLabelText('Sort books, now by author')).toBeTruthy();
  });

  it('drops the Continue reading card and names the list once a view is chosen', async () => {
    await show({ books: [books[0]], total: 3, view: { sort: 'recent', filter: 'reading', shelf: null } });
    expect(screen.queryByText('CONTINUE READING')).toBeNull();
    expect(screen.getByText('Reading · 1 book')).toBeTruthy();
    expect(screen.getByLabelText(/^Title a by Author a/)).toBeTruthy();
  });

  it('says when the filter hides every book, and lets the person clear it', async () => {
    const onResetView = jest.fn();
    await show({ books: [], total: 3, view: { sort: 'recent', filter: 'finished', shelf: null }, onResetView });
    expect(screen.getByText('No finished books yet.')).toBeTruthy();
    expect(screen.queryByText('Your library is empty')).toBeNull();
    await fireEvent.press(screen.getByText('Show all books'));
    expect(onResetView).toHaveBeenCalled();
  });

  it('is still the empty library when there are no books at all', async () => {
    await show({ books: [], total: 0 });
    expect(screen.getByText('Your library is empty')).toBeTruthy();
  });
});

describe('shelves', () => {
  const books = [book('a', { progress: 0.4 })];
  it('has a Shelves button that opens the chooser', async () => {
    const onOpenShelves = jest.fn();
    await show({ books, onOpenShelves });
    await fireEvent.press(screen.getByLabelText('Shelves, showing all books'));
    expect(onOpenShelves).toHaveBeenCalled();
  });
  it('shows the shelf name on the button and in the heading, without the Continue reading card', async () => {
    await show({ books, total: 3, shelfName: 'Tamil', view: { sort: 'recent', filter: 'all', shelf: 's1' } });
    expect(screen.getByLabelText('Shelves, showing Tamil')).toBeTruthy();
    expect(screen.getByText('Tamil · 1 book')).toBeTruthy();
    expect(screen.queryByText('CONTINUE READING')).toBeNull();
  });
  it('says an empty shelf is empty, and how to fill it', async () => {
    await show({ books: [], total: 3, shelfName: 'Tamil', view: { sort: 'recent', filter: 'all', shelf: 's1' } });
    expect(screen.getByText(/“Tamil” has no books yet/)).toBeTruthy();
  });
});
