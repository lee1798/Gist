import { cameraHint, hasText, permissionButtonLabel, permissionMessage, permissionView, pickedImageUri, scanCard, SCANNED_BOOK, wordCount, wordsFoundMessage } from './scan';

describe('permissionView', () => {
  it('waits until the phone answers', () => expect(permissionView(null)).toBe('loading'));
  it('shows the camera when allowed', () => expect(permissionView({ granted: true, canAskAgain: true })).toBe('granted'));
  it('asks when not allowed yet and Android will still ask', () => expect(permissionView({ granted: false, canAskAgain: true })).toBe('ask'));
  it('sends the person to settings when Android will not ask again', () => expect(permissionView({ granted: false, canAskAgain: false })).toBe('blocked'));
  it('trusts granted even if canAskAgain is false', () => expect(permissionView({ granted: true, canAskAgain: false })).toBe('granted'));
});

describe('permission wording', () => {
  it('matches the state', () => {
    expect(permissionButtonLabel('ask')).toBe('Allow camera');
    expect(permissionButtonLabel('blocked')).toBe('Open settings');
    expect(permissionMessage('ask')).toMatch(/Photos stay on your phone/);
    expect(permissionMessage('blocked')).toMatch(/phone settings/);
  });
});

describe('reading a page', () => {
  it('needs at least one paragraph of text', () => {
    expect(hasText([])).toBe(false);
    expect(hasText(['a'])).toBe(true);
  });
  it('counts words across paragraphs and ignores extra spaces', () => {
    expect(wordCount(['One two  three', ' four\nfive '])).toBe(5);
    expect(wordCount([])).toBe(0);
    expect(wordCount(['   '])).toBe(0);
  });
  it('words the result line and the camera hint', () => {
    expect(wordsFoundMessage(42)).toBe('42 words found. Tap any word to translate.');
    expect(cameraHint(true)).toBe('Reading the page…');
    expect(cameraHint(false)).toBe('Fit the page inside the frame');
  });
});

describe('pickedImageUri', () => {
  it('gives the first photo', () => expect(pickedImageUri({ canceled: false, assets: [{ uri: 'file:///a.jpg' }, { uri: 'file:///b.jpg' }] })).toBe('file:///a.jpg'));
  it('gives null when cancelled or empty', () => {
    expect(pickedImageUri({ canceled: true, assets: null })).toBeNull();
    expect(pickedImageUri({ canceled: true, assets: [{ uri: 'x' }] })).toBeNull();
    expect(pickedImageUri({ canceled: false, assets: [] })).toBeNull();
    expect(pickedImageUri({ canceled: false })).toBeNull();
  });
});

it('saves a scanned word as a card from "Scanned page"', () => {
  expect(scanCard({ word: 'harbour', translation: 'துறைமுகம்', meaning: 'a port', pos: 'noun' })).toEqual({ word: 'harbour', translation: 'துறைமுகம்', meaning: 'a port', book: SCANNED_BOOK });
});
