import { EpubSettings } from './EpubView';
import { fontById } from './fonts';
import { fontSizeFor, marginFor, ReaderSettings, readingThemes, resolveReadingTheme } from './readerSettings';

export function toEpubSettings(s: ReaderSettings, insets: { top: number; bottom: number }, appScheme: 'light' | 'dark' = 'light', reduceMotion = false): EpubSettings {
  const page = readingThemes[resolveReadingTheme(s.theme, appScheme)];
  return {
    fontFamily: fontById(s.font).css,
    fontSize: fontSizeFor(s.size),
    lineHeight: Number((1.3 + s.spacing * 0.7).toFixed(2)),
    margin: marginFor(s.margin),
    align: s.align,
    color: page.text,
    bg: page.bg,
    flow: s.pageTurn === 'scroll' ? 'scroll' : 'pages',
    insetTop: insets.top,
    insetBottom: insets.bottom,
    highlight: '#E8588A',
    reduceMotion,
    pageAnimation: s.pageAnimation,
  };
}
