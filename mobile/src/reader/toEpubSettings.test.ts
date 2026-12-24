import { defaultSettings } from './readerSettings';
import { toEpubSettings } from './toEpubSettings';

const insets = { top: 20, bottom: 20 };

it('sends the chosen page animation to the page engine', () => {
  for (const a of ['slide', 'fade', 'none'] as const) expect(toEpubSettings({ ...defaultSettings, pageAnimation: a }, insets).pageAnimation).toBe(a);
});

it('sends the phone\'s reduce-motion setting too, which the engine lets win over the animation', () => {
  expect(toEpubSettings({ ...defaultSettings, pageAnimation: 'slide' }, insets, 'light', true)).toMatchObject({ pageAnimation: 'slide', reduceMotion: true });
});

it('still maps Pages and Scroll', () => {
  expect(toEpubSettings({ ...defaultSettings, pageTurn: 'scroll' }, insets).flow).toBe('scroll');
  expect(toEpubSettings({ ...defaultSettings, pageTurn: 'pages' }, insets).flow).toBe('pages');
});
