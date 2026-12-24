import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { BackupScreen } from './BackupScreen';
import { ThemeProvider } from '../theme';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockModel: Record<string, unknown>;
jest.mock('../presenters/useBackupPresenter', () => ({ useBackupPresenter: () => mockModel }));

const fn = () => jest.fn();
const base = () => ({ busy: null, message: null, pendingDescription: null, saveBackup: fn(), chooseFile: fn(), confirmRestore: fn(), cancelRestore: fn(), close: fn() });
const props = { navigation: {} } as React.ComponentProps<typeof BackupScreen>;
const show = async () => render(<ThemeProvider><BackupScreen {...props} /></ThemeProvider>);

it('explains what is and is not saved, with working buttons', async () => {
  const m = base();
  mockModel = m;
  await show();
  expect(screen.getByText(/Book files are not included/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Back up now'));
  await fireEvent.press(screen.getByLabelText('Choose a backup file'));
  await fireEvent.press(screen.getByLabelText('Back'));
  expect(m.saveBackup).toHaveBeenCalled();
  expect(m.chooseFile).toHaveBeenCalled();
  expect(m.close).toHaveBeenCalled();
});

it('shows progress and disables both buttons while working', async () => {
  mockModel = { ...base(), busy: 'saving' };
  await show();
  expect(screen.getByLabelText('Preparing…').props.accessibilityState).toMatchObject({ disabled: true });
  expect(screen.getByLabelText('Choose a backup file').props.accessibilityState).toMatchObject({ disabled: true });
});

it('asks to confirm a chosen file, then restores or cancels', async () => {
  const m = { ...base(), pendingDescription: 'Backup from 2026-12-15: 2 books, 1 word, 0 highlights, 0 bookmarks.' };
  mockModel = m;
  await show();
  expect(screen.getByText(/Backup from 2026-12-15/)).toBeTruthy();
  expect(screen.getByText(/settings will be replaced/)).toBeTruthy();
  expect(screen.queryByLabelText('Choose a backup file')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Restore'));
  await fireEvent.press(screen.getByLabelText('Cancel'));
  expect(m.confirmRestore).toHaveBeenCalled();
  expect(m.cancelRestore).toHaveBeenCalled();
});

it('shows success and error messages', async () => {
  mockModel = { ...base(), message: { kind: 'ok', text: 'Restored 1 book.' } };
  const first = await show();
  expect(screen.getByText('Restored 1 book.')).toBeTruthy();
  await first.unmount();
  mockModel = { ...base(), message: { kind: 'error', text: 'That is not a Gist backup file.' } };
  await show();
  expect(screen.getByText('That is not a Gist backup file.')).toBeTruthy();
});
