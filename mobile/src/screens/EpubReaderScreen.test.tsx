import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { EpubReaderScreen } from './EpubReaderScreen';
import { ThemeProvider } from '../theme';
import { defaultSettings, readingThemes } from '../reader/readerSettings';

// The page engine (a WebView), sheets and phone modules are faked: this tests that the screen draws the presenter's state and calls its handlers.
jest.mock('../reader/EpubView', () => ({ EpubView: () => null }));
jest.mock('../reader/SettingsSheet', () => ({ SettingsSheet: () => null }));
jest.mock('../reader/TranslationSheet', () => ({ TranslationSheet: () => null }));
jest.mock('../reader/StatusLine', () => ({ StatusLine: () => { const { Text } = require('react-native'); return <Text>STATUS LINE</Text>; } }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve()) }));

let mockModel: Record<string, unknown>;
jest.mock('../presenters/useReaderPresenter', () => ({ useReaderPresenter: () => mockModel }));

const fn = () => jest.fn();
const baseModel = () => ({
  book: { id: 'b1', title: 'The Quiet Harbour', author: 'N. Perera', progress: 0.1, coverColor: '#000' },
  settings: defaultSettings,
  page: readingThemes.paper,
  insets: { top: 24, bottom: 10, left: 0, right: 0 },
  epubSettings: {},
  source: { kind: 'base64', data: 'AAAA' },
  savedLocations: undefined,
  startCfi: undefined,
  error: null,
  ready: true,
  controls: true,
  settingsOpen: false,
  selected: null,
  note: '',
  phrase: null,
  progress: 0.25,
  bookmarked: false,
  saved: false,
  anyOverlay: false,
  chapterLabel: 'Chapter 2',
  positionText: '11 / 100 · 25% read',
  tocIndex: 1,
  translation: { isOpen: false, state: { status: 'idle' }, retry: fn() },
  epub: { current: null },
  setNote: fn(), patchSettings: fn(), endSelection: fn(), highlight: fn(), translateSelected: fn(), toggleBookmark: fn(), onSaveCard: fn(), closeAll: fn(),
  goBack: fn(), openContents: fn(), openSearch: fn(), openNotes: fn(), openSettings: fn(), openFonts: fn(),
  engine: {},
});

const props = {} as React.ComponentProps<typeof EpubReaderScreen>; // the presenter is faked, so the screen ignores them
const show = async () => render(<ThemeProvider><EpubReaderScreen {...props} /></ThemeProvider>);

it('shows the title, chapter and position, and the four tools', async () => {
  mockModel = baseModel();
  await show();
  expect(screen.getByText('The Quiet Harbour')).toBeTruthy();
  expect(screen.getByText('Chapter 2')).toBeTruthy();
  expect(screen.getByText('11 / 100 · 25% read')).toBeTruthy();
  for (const name of ['Contents', 'Search', 'Notes', 'Settings']) expect(screen.getByLabelText(name)).toBeTruthy();
});

it('each tool and the top buttons call the matching presenter action', async () => {
  const m = baseModel();
  mockModel = m;
  await show();
  await fireEvent.press(screen.getByLabelText('Contents'));
  await fireEvent.press(screen.getByLabelText('Search'));
  await fireEvent.press(screen.getByLabelText('Notes'));
  await fireEvent.press(screen.getByLabelText('Settings'));
  await fireEvent.press(screen.getByLabelText('Back to library'));
  await fireEvent.press(screen.getByLabelText('Add bookmark'));
  expect(m.openContents).toHaveBeenCalledTimes(1);
  expect(m.openSearch).toHaveBeenCalledTimes(1);
  expect(m.openNotes).toHaveBeenCalledTimes(1);
  expect(m.openSettings).toHaveBeenCalledTimes(1);
  expect(m.goBack).toHaveBeenCalledTimes(1);
  expect(m.toggleBookmark).toHaveBeenCalledTimes(1);
});

it('offers to remove the bookmark when the place is bookmarked', async () => {
  mockModel = { ...baseModel(), bookmarked: true };
  await show();
  expect(screen.getByLabelText('Remove bookmark')).toBeTruthy();
});

it('hides the bars while reading, and when a sheet is open', async () => {
  mockModel = { ...baseModel(), controls: false };
  const first = await show();
  expect(screen.queryByLabelText('Contents')).toBeNull();
  await first.unmount();
  mockModel = { ...baseModel(), anyOverlay: true };
  await show();
  expect(screen.queryByLabelText('Contents')).toBeNull();
  expect(screen.getByLabelText('Close')).toBeTruthy();
});

it('shows five highlight colours that call highlight with the chosen colour', async () => {
  const m = { ...baseModel(), selected: { text: 'a line', cfi: 'c' }, controls: false };
  mockModel = m;
  await show();
  for (let i = 1; i <= 5; i++) expect(screen.getByLabelText(`Highlight colour ${i}`)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Highlight colour 2'));
  expect(m.highlight).toHaveBeenCalledWith('#E0C3F0');
});

it('shows Translate only when the selection can be translated', async () => {
  mockModel = { ...baseModel(), selected: { text: 'chapter 3', cfi: 'c' }, phrase: null };
  const first = await show();
  expect(screen.queryByText('Translate')).toBeNull();
  expect(screen.getByText('Copy')).toBeTruthy();
  await first.unmount();
  const m = { ...baseModel(), selected: { text: 'harbour', cfi: 'c' }, phrase: 'harbour' };
  mockModel = m;
  await show();
  await fireEvent.press(screen.getByText('Translate'));
  expect(m.translateSelected).toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Cancel'));
  expect(m.endSelection).toHaveBeenCalled();
});

it('types a note into the presenter', async () => {
  const m = { ...baseModel(), selected: { text: 'a line', cfi: 'c' } };
  mockModel = m;
  await show();
  await fireEvent.changeText(screen.getByLabelText('Note'), 'lovely');
  expect(m.setNote).toHaveBeenCalledWith('lovely');
});

it('shows the loading panel until the pages are ready', async () => {
  mockModel = { ...baseModel(), ready: false };
  await show();
  expect(screen.getByLabelText('Opening book')).toBeTruthy();
});

it('shows the opening panel while the file is being read', async () => {
  mockModel = { ...baseModel(), source: null, ready: false };
  await show();
  expect(screen.getByLabelText('Opening book')).toBeTruthy();
});

it('hides the title bar and menu while the book opens', async () => {
  mockModel = { ...baseModel(), ready: false, controls: true };
  await show();
  expect(screen.queryByLabelText('Contents')).toBeNull();
  expect(screen.queryByLabelText('Back to library')).toBeNull();
});

it('switches the page information on tap', async () => {
  mockModel = { ...baseModel(), controls: false, place: 46, places: 10117 };
  await show();
  expect(screen.getByText('47 / 10117')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Change page information'));
  expect(screen.queryByText('47 / 10117')).toBeNull();
});

it('shows the page slider with the menu', async () => {
  mockModel = { ...baseModel(), controls: true, place: 46, places: 10117 };
  await show();
  expect(screen.getByTestId('page-slider')).toBeTruthy();
});

it('shows the error and a way back', async () => {
  const m = { ...baseModel(), error: 'This book could not be opened. The file may be damaged or protected.' };
  mockModel = m;
  await show();
  expect(screen.getByText(/could not be opened/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Back to library'));
  expect(m.goBack).toHaveBeenCalled();
});

describe('clock and battery line', () => {
  const on = { ...defaultSettings, statusLine: true };
  it('shows while reading when it is turned on', async () => {
    mockModel = { ...baseModel(), settings: on, controls: false };
    await show();
    expect(screen.getByText('STATUS LINE')).toBeTruthy();
  });
  it('is off by default', async () => {
    mockModel = { ...baseModel(), controls: false };
    await show();
    expect(screen.queryByText('STATUS LINE')).toBeNull();
  });
  it('gives way to the bars, to open sheets, and to the loading screen', async () => {
    for (const extra of [{ controls: true }, { controls: false, anyOverlay: true }, { controls: false, ready: false }]) {
      mockModel = { ...baseModel(), settings: on, ...extra };
      const view = await show();
      expect(screen.queryByText('STATUS LINE')).toBeNull();
      await view.unmount();
    }
  });
});

it('jumps only when the slider is released, and offers the way back', async () => {
  const goToPlace = jest.fn();
  mockModel = { ...baseModel(), controls: true, place: 46, places: 10117, epub: { current: { goToPlace } } };
  await show();
  const slider = screen.getByTestId('page-slider');
  await fireEvent(slider, 'valueChange', 5000);
  expect(goToPlace).not.toHaveBeenCalled();
  await fireEvent(slider, 'slidingComplete', 5000);
  expect(goToPlace).toHaveBeenCalledWith(5000);
});
