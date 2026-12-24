import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ShelvesScreen } from './ShelvesScreen';
import { ThemeProvider } from '../theme';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockModel: Record<string, unknown>;
jest.mock('../presenters/useShelvesPresenter', () => ({ useShelvesPresenter: () => mockModel }));

const fn = () => jest.fn();
const base = () => ({
  rows: [{ id: 's1', name: 'Tamil', countLabel: '2 books' }, { id: 's2', name: 'To read', countLabel: '0 books' }],
  newName: '', newError: null, editingId: null, editName: '', editError: null, deletingId: null, deletingName: undefined,
  setNewName: fn(), addShelf: fn(), startRename: fn(), setEditName: fn(), saveRename: fn(), cancelRename: fn(), askDelete: fn(), confirmDelete: fn(), cancelDelete: fn(), close: fn(),
});
const props = { navigation: {} } as React.ComponentProps<typeof ShelvesScreen>;
const show = async () => render(<ThemeProvider><ShelvesScreen {...props} /></ThemeProvider>);

it('lists shelves with their counts and says what shelves are for', async () => {
  mockModel = base();
  await show();
  expect(screen.getByText('Tamil')).toBeTruthy();
  expect(screen.getByText('2 books')).toBeTruthy();
  expect(screen.getByText(/Removing a shelf never removes its books/)).toBeTruthy();
});

it('says when there are no shelves', async () => {
  mockModel = { ...base(), rows: [] };
  await show();
  expect(screen.getByText('No shelves yet.')).toBeTruthy();
});

it('adds a shelf from the box and the button', async () => {
  const m = base();
  mockModel = m;
  await show();
  await fireEvent.changeText(screen.getByLabelText('New shelf name'), 'Poetry');
  await fireEvent.press(screen.getByLabelText('Add shelf'));
  expect(m.setNewName).toHaveBeenCalledWith('Poetry');
  expect(m.addShelf).toHaveBeenCalled();
});

it('shows a name problem as an alert', async () => {
  mockModel = { ...base(), newError: 'Give the shelf a name.' };
  await show();
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.getByText('Give the shelf a name.')).toBeTruthy();
});

it('starts a rename or a delete for the right shelf', async () => {
  const m = base();
  mockModel = m;
  await show();
  await fireEvent.press(screen.getByLabelText('Rename To read'));
  await fireEvent.press(screen.getByLabelText('Delete Tamil'));
  expect(m.startRename).toHaveBeenCalledWith('s2');
  expect(m.askDelete).toHaveBeenCalledWith('s1');
});

it('edits a name in place, with save and cancel', async () => {
  const m = { ...base(), editingId: 's1', editName: 'Tamil' };
  mockModel = m;
  await show();
  await fireEvent.changeText(screen.getByLabelText('Shelf name'), 'Tamil books');
  await fireEvent.press(screen.getByLabelText('Save'));
  await fireEvent.press(screen.getByLabelText('Cancel'));
  expect(m.setEditName).toHaveBeenCalledWith('Tamil books');
  expect(m.saveRename).toHaveBeenCalled();
  expect(m.cancelRename).toHaveBeenCalled();
});

it('asks before deleting and says the books stay', async () => {
  const m = { ...base(), deletingId: 's1' };
  mockModel = m;
  await show();
  expect(screen.getByText(/Delete “Tamil”\? The books stay in your library\./)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Delete shelf'));
  await fireEvent.press(screen.getByLabelText('Keep'));
  expect(m.confirmDelete).toHaveBeenCalled();
  expect(m.cancelDelete).toHaveBeenCalled();
});
