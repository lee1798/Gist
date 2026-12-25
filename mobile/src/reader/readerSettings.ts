import { FontId } from './fonts';

export type ReadingTheme = 'white' | 'paper' | 'sepia' | 'dark' | 'black';

/** 'auto' follows the app: dark when the app is dark, paper otherwise. */
export type ThemeChoice = ReadingTheme | 'auto';

export type ReaderSettings = {
  theme: ThemeChoice;
  font: FontId;
  size: number; // 0..1
  spacing: number; // 0..1
  margin: number; // 0..1
  brightness: number; // 0..1
  align: 'left' | 'justify';
  pageTurn: 'pages' | 'scroll';
  /** How a page turn looks in Pages mode. */
  pageAnimation: 'slide' | 'reveal' | 'fade' | 'none';
  /** Show the time and battery level at the foot of the page while reading. */
  statusLine: boolean;
  orientation: 'auto' | 'portrait' | 'landscape';
  invertTaps?: boolean;
  twoColumns?: boolean;
  hyphenate?: boolean;
  textOnly?: boolean;
};

export const defaultSettings: ReaderSettings = {
  theme: 'auto',
  font: 'lora',
  size: 0.4,
  spacing: 0.5,
  margin: 0.4,
  brightness: 1,
  align: 'left',
  pageTurn: 'pages',
  pageAnimation: 'fade', // the look the reader had before this was a choice
  statusLine: false, // off until the reader asks for it
  orientation: 'auto',
};

export const readingThemes: Record<ReadingTheme, { bg: string; text: string; label: string }> = {
  white: { bg: '#FFFFFF', text: '#2A1630', label: 'White' },
  paper: { bg: '#F7F0F4', text: '#2A1630', label: 'Paper' },
  sepia: { bg: '#EADFC8', text: '#3A2E1C', label: 'Sepia' },
  dark: { bg: '#170D1C', text: '#F5E9FA', label: 'Dark' },
  black: { bg: '#000000', text: '#D8D0DC', label: 'Black' },
};

export const fontSizeFor = (v: number) => Math.round(16 + v * 12);
export const lineHeightFor = (size: number, v: number) => Math.round(size * (1.3 + v * 0.7));
export const marginFor = (v: number) => Math.round(16 + v * 28);

export function resolveReadingTheme(choice: ThemeChoice, appScheme: 'light' | 'dark'): ReadingTheme {
  return choice === 'auto' ? (appScheme === 'dark' ? 'dark' : 'paper') : choice;
}
