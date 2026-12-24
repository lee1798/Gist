import { Linking } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { recognizeText } from '../services/ocr';
import { haptics } from '../ui/haptics';
import { useScanPresenter } from './useScanPresenter';

// Everything outside the presenter is faked, so this tests only the presenter's own behaviour.
const mockRequest = jest.fn();
const mockAddCard = jest.fn();
let mockPermission: object | null = { granted: true, canAskAgain: true };
let mockHasWord = false;
const mockTr = { state: { status: 'idle' } as object, isOpen: false, open: jest.fn(), close: jest.fn(), retry: jest.fn(), selectedKey: null };

jest.mock('expo-camera', () => ({ CameraView: () => null, useCameraPermissions: () => [mockPermission, mockRequest] }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('../services/ocr', () => ({ recognizeText: jest.fn() }));
jest.mock('../ui/haptics', () => ({ haptics: { success: jest.fn() } }));
jest.mock('../flashcards/FlashcardsProvider', () => ({ useFlashcards: () => ({ addCard: mockAddCard, hasWord: () => mockHasWord }) }));
jest.mock('../reader/useWordTranslation', () => ({ useWordTranslation: () => mockTr }));

const ocr = recognizeText as jest.Mock;
const gallery = ImagePicker.launchImageLibraryAsync as jest.Mock;
const nav = { goBack: jest.fn() };
const setup = async () => renderHook(() => useScanPresenter(nav));
const withCamera = async () => {
  const view = await setup();
  const takePictureAsync = jest.fn(() => Promise.resolve({ uri: 'file:///photo.jpg' }));
  view.result.current.camera.current = { takePictureAsync } as never;
  return { ...view, takePictureAsync };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockPermission = { granted: true, canAskAgain: true };
  mockHasWord = false;
  mockTr.state = { status: 'idle' };
});

describe('camera permission', () => {
  it.each([
    [null, 'loading'],
    [{ granted: true, canAskAgain: true }, 'granted'],
    [{ granted: false, canAskAgain: true }, 'ask'],
    [{ granted: false, canAskAgain: false }, 'blocked'],
  ])('%j -> %s', async (permission, view) => {
    mockPermission = permission;
    expect((await setup()).result.current.view).toBe(view);
  });

  it('asks Android for access when it can', async () => {
    mockPermission = { granted: false, canAskAgain: true };
    const { result } = await setup();
    result.current.onPermissionPress();
    expect(mockRequest).toHaveBeenCalled();
  });

  it('opens the phone settings when access is blocked', async () => {
    mockPermission = { granted: false, canAskAgain: false };
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const { result } = await setup();
    result.current.onPermissionPress();
    expect(open).toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
  });
});

describe('reading a page', () => {
  it('takes a photo, reads it and shows the words', async () => {
    ocr.mockResolvedValue(['The harbour was quiet.', 'Boats slept.']);
    const { result, takePictureAsync } = await withCamera();
    await act(async () => { await result.current.capture(); });
    expect(takePictureAsync).toHaveBeenCalledWith({ quality: 0.6 });
    expect(ocr).toHaveBeenCalledWith('file:///photo.jpg');
    expect(result.current.phase).toBe('result');
    expect(result.current.paragraphs).toEqual(['The harbour was quiet.', 'Boats slept.']);
    expect(result.current.wordsFound).toBe('6 words found. Tap any word to translate.');
  });

  it('shows "Reading the page…" and locks the buttons while the text is read', async () => {
    let finish!: (v: string[]) => void;
    ocr.mockReturnValue(new Promise((r) => { finish = r; }));
    const { result } = await withCamera();
    let done!: Promise<void>;
    await act(async () => { done = result.current.capture(); });
    expect(result.current.phase).toBe('processing');
    expect(result.current.processing).toBe(true);
    expect(result.current.hint).toBe('Reading the page…');
    await act(async () => { finish(['x']); await done; });
    expect(result.current.processing).toBe(false);
  });

  it('shows the error page when no text is found', async () => {
    ocr.mockResolvedValue([]);
    const { result } = await withCamera();
    await act(async () => { await result.current.capture(); });
    expect(result.current.phase).toBe('error');
  });

  it('shows the error page when text recognition fails', async () => {
    ocr.mockRejectedValue(new Error('mlkit'));
    const { result } = await withCamera();
    await act(async () => { await result.current.capture(); });
    expect(result.current.phase).toBe('error');
  });

  it('shows the error page when the camera cannot take the photo', async () => {
    const { result, takePictureAsync } = await withCamera();
    takePictureAsync.mockRejectedValue(new Error('camera busy'));
    await act(async () => { await result.current.capture(); });
    expect(result.current.phase).toBe('error');
    expect(ocr).not.toHaveBeenCalled();
  });

  it('does nothing when the camera is not ready', async () => {
    const { result } = await setup();
    await act(async () => { await result.current.capture(); });
    expect(result.current.phase).toBe('camera');
  });

  it('reads a photo chosen from the gallery', async () => {
    gallery.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///gallery.jpg' }] });
    ocr.mockResolvedValue(['Hello there']);
    const { result } = await setup();
    await act(async () => { await result.current.pickFromGallery(); });
    expect(gallery).toHaveBeenCalledWith({ mediaTypes: ['images'], quality: 0.8 });
    expect(ocr).toHaveBeenCalledWith('file:///gallery.jpg');
    expect(result.current.phase).toBe('result');
  });

  it('stays on the camera when the gallery is closed without a choice', async () => {
    gallery.mockResolvedValue({ canceled: true, assets: null });
    const { result } = await setup();
    await act(async () => { await result.current.pickFromGallery(); });
    expect(ocr).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('camera');
  });

  it('goes back to the camera on retake, closing any open translation', async () => {
    ocr.mockResolvedValue(['Hello']);
    const { result } = await withCamera();
    await act(async () => { await result.current.capture(); });
    await act(async () => { result.current.retake(); });
    expect(mockTr.close).toHaveBeenCalled();
    expect(result.current.phase).toBe('camera');
    expect(result.current.paragraphs).toEqual([]);
  });
});

describe('small controls', () => {
  it('toggles the flash', async () => {
    const { result } = await setup();
    expect(result.current.torch).toBe(false);
    await act(async () => { result.current.toggleTorch(); });
    expect(result.current.torch).toBe(true);
    await act(async () => { result.current.toggleTorch(); });
    expect(result.current.torch).toBe(false);
  });

  it('closes by going back', async () => {
    (await setup()).result.current.close();
    expect(nav.goBack).toHaveBeenCalled();
  });
});

describe('saving a word', () => {
  it('saves the translated word as a card from "Scanned page"', async () => {
    mockTr.state = { status: 'ok', data: { word: 'harbour', translation: 'துறைமுகம்', meaning: 'a port' } };
    const { result } = await setup();
    await act(async () => { result.current.saveCard(); });
    expect(haptics.success).toHaveBeenCalled();
    expect(mockAddCard).toHaveBeenCalledWith({ word: 'harbour', translation: 'துறைமுகம்', meaning: 'a port', book: 'Scanned page' });
  });

  it('saves nothing until there is a translation', async () => {
    const { result } = await setup();
    await act(async () => { result.current.saveCard(); });
    expect(mockAddCard).not.toHaveBeenCalled();
  });

  it('knows when the word is already saved', async () => {
    mockTr.state = { status: 'ok', data: { word: 'harbour', translation: 't', meaning: 'm' } };
    mockHasWord = true;
    expect((await setup()).result.current.saved).toBe(true);
    mockHasWord = false;
    expect((await setup()).result.current.saved).toBe(false);
  });
});
