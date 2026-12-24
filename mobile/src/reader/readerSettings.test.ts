import { defaultSettings, fontSizeFor, lineHeightFor, marginFor, resolveReadingTheme } from './readerSettings';

describe('resolveReadingTheme', () => {
  it('follows the app when the reader theme is auto', () => {
    expect(resolveReadingTheme('auto', 'light')).toBe('paper');
    expect(resolveReadingTheme('auto', 'dark')).toBe('dark');
  });
  it('keeps a theme the reader chose, whatever the app does', () => {
    expect(resolveReadingTheme('sepia', 'dark')).toBe('sepia');
    expect(resolveReadingTheme('white', 'dark')).toBe('white');
  });
  it('starts on auto', () => expect(defaultSettings.theme).toBe('auto'));
});

describe('size helpers', () => {
  it('maps 0..1 to sensible sizes', () => {
    expect(fontSizeFor(0)).toBe(16);
    expect(fontSizeFor(1)).toBe(28);
    expect(marginFor(0)).toBe(16);
    expect(marginFor(1)).toBe(44);
    expect(lineHeightFor(20, 0)).toBe(26);
    expect(lineHeightFor(20, 1)).toBe(40);
  });
});

describe('page animation', () => {
  it('starts as the fade the reader always had', () => expect(defaultSettings.pageAnimation).toBe('fade'));
});

describe('clock and battery line', () => {
  it('is off until the reader turns it on', () => expect(defaultSettings.statusLine).toBe(false));
});
