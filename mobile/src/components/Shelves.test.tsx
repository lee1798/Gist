import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { BookShelvesSheet } from './BookShelvesSheet';
import { BookOptionsSheet } from './BookSheets';
import { ShelfSheet } from './ShelfSheet';
import { ThemeProvider } from '../theme';

// The sheets' slide animation is not what is tested here.
jest.mock('./SheetModal', () => ({ SheetModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => (visible ? <>{children}</> : null) }));

const wrap = async (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
const book = { id: 'a', title: 'The Quiet Harbour', author: 'N. Perera', progress: 0.3, coverColor: '#000' };

describe('ShelfSheet', () => {
  const shelves = [{ id: 's1', name: 'Tamil', count: 2 }, { id: 's2', name: 'To read', count: 0 }];
  const show = (o: Partial<React.ComponentProps<typeof ShelfSheet>> = {}) =>
    wrap(<ShelfSheet visible shelves={shelves} total={5} activeId={null} onChoose={jest.fn()} onManage={jest.fn()} onClose={jest.fn()} {...o} />);

  it('lists All books and every shelf with counts, the active one selected', async () => {
    await show({ activeId: 's1' });
    expect(screen.getByLabelText('All books, 5 books').props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.getByLabelText('Tamil, 2 books').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('To read, 0 books')).toBeTruthy();
  });
  it('chooses a shelf, or all books with null', async () => {
    const onChoose = jest.fn();
    await show({ onChoose });
    await fireEvent.press(screen.getByLabelText('To read, 0 books'));
    await fireEvent.press(screen.getByLabelText('All books, 5 books'));
    expect(onChoose).toHaveBeenNthCalledWith(1, 's2');
    expect(onChoose).toHaveBeenNthCalledWith(2, null);
  });
  it('opens Manage shelves', async () => {
    const onManage = jest.fn();
    await show({ onManage });
    await fireEvent.press(screen.getByLabelText('Manage shelves'));
    expect(onManage).toHaveBeenCalled();
  });
  it('shows nothing when closed', async () => {
    await show({ visible: false });
    expect(screen.queryByText('Manage shelves')).toBeNull();
  });
});

describe('BookShelvesSheet', () => {
  const choices = [{ id: 's1', name: 'Tamil', checked: true }, { id: 's2', name: 'To read', checked: false }];
  const show = (o: Partial<React.ComponentProps<typeof BookShelvesSheet>> = {}) =>
    wrap(<BookShelvesSheet book={book} choices={choices} onToggle={jest.fn()} onCreate={jest.fn(() => null)} onClose={jest.fn()} {...o} />);

  it('names the book and shows which shelves it is on', async () => {
    await show();
    expect(screen.getByText('The Quiet Harbour')).toBeTruthy();
    expect(screen.getByLabelText('Tamil').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByLabelText('To read').props.accessibilityState).toMatchObject({ checked: false });
  });
  it('toggles a shelf', async () => {
    const onToggle = jest.fn();
    await show({ onToggle });
    await fireEvent.press(screen.getByLabelText('To read'));
    expect(onToggle).toHaveBeenCalledWith('s2');
  });
  it('invites making a first shelf when there are none', async () => {
    await show({ choices: [] });
    expect(screen.getByText(/You have no shelves yet/)).toBeTruthy();
  });
  it('creates a shelf from the typed name and clears the box when it worked', async () => {
    const onCreate = jest.fn(() => null);
    await show({ onCreate });
    await fireEvent.changeText(screen.getByLabelText('New shelf name'), 'Poetry');
    await fireEvent.press(screen.getByLabelText('Make shelf and add book'));
    expect(onCreate).toHaveBeenCalledWith('Poetry');
    expect(screen.getByLabelText('New shelf name').props.value).toBe('');
  });
  it('shows the problem and keeps the typed name when the name is not allowed', async () => {
    await show({ onCreate: jest.fn(() => 'You already have a shelf with that name.') });
    await fireEvent.changeText(screen.getByLabelText('New shelf name'), 'tamil');
    await fireEvent.press(screen.getByLabelText('Make shelf and add book'));
    expect(screen.getByText('You already have a shelf with that name.')).toBeTruthy();
    expect(screen.getByLabelText('New shelf name').props.value).toBe('tamil');
  });
  it('closes with Done', async () => {
    const onClose = jest.fn();
    await show({ onClose });
    await fireEvent.press(screen.getByLabelText('Done'));
    expect(onClose).toHaveBeenCalled();
  });
  it('shows nothing without a book', async () => {
    await show({ book: null });
    expect(screen.queryByText('Shelves')).toBeNull();
  });
});

describe('book options', () => {
  it('has a Shelves row that opens the shelves for that book', async () => {
    const onShelves = jest.fn();
    await wrap(<BookOptionsSheet book={book} onClose={jest.fn()} onMarkFinished={jest.fn()} onRemove={jest.fn()} onShelves={onShelves} />);
    expect(screen.queryByText(/coming soon/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Shelves'));
    expect(onShelves).toHaveBeenCalledWith(book);
  });
});
