import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ScanScreen } from './ScanScreen';
import { ThemeProvider } from '../theme';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-camera', () => ({ CameraView: () => null }));
jest.mock('../reader/ReaderText', () => ({ ReaderText: ({ paragraphs }: { paragraphs: string[] }) => { const { Text } = require('react-native'); return <Text>{paragraphs.join(' ')}</Text>; } }));
jest.mock('../reader/TranslationSheet', () => ({ TranslationSheet: () => null }));
let mockModel: Record<string, unknown>;
jest.mock('../presenters/useScanPresenter', () => ({ useScanPresenter: () => mockModel }));

const fn = () => jest.fn();
const base = () => ({
  view: 'granted', phase: 'camera', paragraphs: [], torch: false, camera: { current: null }, saved: false, hint: 'Fit the page inside the frame', wordsFound: '4 words found. Tap any word to translate.', processing: false,
  translation: { isOpen: false, state: { status: 'idle' }, selectedKey: null, open: fn(), close: fn(), retry: fn() },
  onPermissionPress: fn(), toggleTorch: fn(), capture: fn(), pickFromGallery: fn(), retake: fn(), close: fn(), saveCard: fn(),
});
const props = { navigation: {} } as React.ComponentProps<typeof ScanScreen>;
const show = async () => render(<ThemeProvider><ScanScreen {...props} /></ThemeProvider>);

describe('permission screens', () => {
  it('shows nothing but the background while the phone answers', async () => {
    mockModel = { ...base(), view: 'loading' };
    await show();
    expect(screen.queryByText('Allow camera access')).toBeNull();
    expect(screen.queryByLabelText('Take photo')).toBeNull();
  });

  it('asks for access, with a working button and a way out', async () => {
    const m = { ...base(), view: 'ask' };
    mockModel = m;
    await show();
    expect(screen.getByText('Allow camera access')).toBeTruthy();
    expect(screen.getByText(/Photos stay on your phone/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Allow camera'));
    await fireEvent.press(screen.getByText('Not now'));
    expect(m.onPermissionPress).toHaveBeenCalled();
    expect(m.close).toHaveBeenCalled();
  });

  it('points to settings when access is blocked', async () => {
    mockModel = { ...base(), view: 'blocked' };
    await show();
    expect(screen.getByText('Open settings')).toBeTruthy();
    expect(screen.getByText(/phone settings/)).toBeTruthy();
  });
});

describe('the camera', () => {
  it('has take photo, gallery, flash and close controls', async () => {
    const m = base();
    mockModel = m;
    await show();
    await fireEvent.press(screen.getByLabelText('Take photo'));
    await fireEvent.press(screen.getByLabelText('Choose a photo from your gallery'));
    await fireEvent.press(screen.getByLabelText('Turn flash on'));
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(m.capture).toHaveBeenCalled();
    expect(m.pickFromGallery).toHaveBeenCalled();
    expect(m.toggleTorch).toHaveBeenCalled();
    expect(m.close).toHaveBeenCalled();
    expect(screen.getByText('Fit the page inside the frame')).toBeTruthy();
  });

  it('offers to turn the flash off when it is on', async () => {
    mockModel = { ...base(), torch: true };
    await show();
    expect(screen.getByLabelText('Turn flash off')).toBeTruthy();
  });

  it('shows the reading hint and disables the buttons while processing', async () => {
    mockModel = { ...base(), phase: 'processing', processing: true, hint: 'Reading the page…' };
    await show();
    expect(screen.getByText('Reading the page…')).toBeTruthy();
    expect(screen.getByLabelText('Take photo').props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('the result and error pages', () => {
  it('shows the scanned text, the word count and a way to retake', async () => {
    const m = { ...base(), phase: 'result', paragraphs: ['The harbour was quiet.'] };
    mockModel = m;
    await show();
    expect(screen.getByText('The harbour was quiet.')).toBeTruthy();
    expect(screen.getByText('4 words found. Tap any word to translate.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Retake'));
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(m.retake).toHaveBeenCalledTimes(2);
  });

  it('shows tips and Retake photo when no text was found', async () => {
    const m = { ...base(), phase: 'error' };
    mockModel = m;
    await show();
    expect(screen.getByText('No text found')).toBeTruthy();
    expect(screen.getByText(/bright, even light/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Retake photo'));
    expect(m.retake).toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(m.close).toHaveBeenCalled();
  });
});
