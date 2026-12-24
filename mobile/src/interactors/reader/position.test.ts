import { largestInsets, positionLine, progressAction, tocIndexFor, toLocation } from './position';

const loc = (o: object = {}) => ({ cfi: 'c', percentage: 0.5, chapter: 'One', ...o });

describe('positionLine', () => {
  it('shows the whole-book place first when it is known', () => {
    expect(positionLine(loc({ place: 2, places: 9756, page: 1, pages: 5 }), 'pages', 0.451)).toBe('3 / 9756 · 45% read');
  });
  it('falls back to the page inside the chapter', () => {
    expect(positionLine(loc({ page: 2, pages: 12 }), 'pages', 0.1)).toBe('Page 2 of 12 in this chapter · 10% read');
  });
  it('shows only the percentage in Scroll mode, for a one-page chapter, or with no location', () => {
    expect(positionLine(loc({ page: 2, pages: 12 }), 'scroll', 0.1)).toBe('10% read');
    expect(positionLine(loc({ page: 1, pages: 1 }), 'pages', 0.1)).toBe('10% read');
    expect(positionLine(null, 'pages', 0)).toBe('0% read');
  });
  it('ignores a places count of zero', () => {
    expect(positionLine(loc({ place: 0, places: 0 }), 'scroll', 0.2)).toBe('20% read');
  });
});

describe('progressAction', () => {
  it('saves progress with the place and day', () => {
    expect(progressAction('b', { cfi: 'c', percentage: 0.25 }, '2026-12-15')).toEqual({ type: 'setProgress', id: 'b', progress: 0.25, cfi: 'c', today: '2026-12-15' });
  });
  it('saves nothing until the engine knows the percentage', () => expect(progressAction('b', { cfi: 'c', percentage: null }, 'd')).toBeNull());
  it('saves 0%', () => expect(progressAction('b', { cfi: 'c', percentage: 0 }, 'd')).not.toBeNull());
});

describe('toLocation', () => {
  it('drops atStart and atEnd', () => {
    expect(toLocation({ ...loc(), atStart: true, atEnd: false })).toEqual({ cfi: 'c', percentage: 0.5, chapter: 'One', page: undefined, pages: undefined, place: undefined, places: undefined });
  });
});

describe('tocIndexFor', () => {
  const toc = [{ label: 'Cover' }, { label: ' Chapter 1 ' }, { label: 'Chapter 2' }];
  it('finds the chapter ignoring spaces around the names', () => expect(tocIndexFor(toc, 'Chapter 1')).toBe(1));
  it('is -1 when the chapter is not listed or the contents are not loaded', () => {
    expect(tocIndexFor(toc, 'Nope')).toBe(-1);
    expect(tocIndexFor(undefined, 'Cover')).toBe(-1);
    expect(tocIndexFor(toc, undefined)).toBe(-1);
  });
});

describe('largestInsets', () => {
  it('never goes down', () => {
    expect(largestInsets({ top: 40, bottom: 20 }, { top: 0, bottom: 24 })).toEqual({ top: 40, bottom: 24 });
  });
  it('starts from whatever the phone reports', () => expect(largestInsets({ top: 0, bottom: 0 }, { top: 30, bottom: 10 })).toEqual({ top: 30, bottom: 10 }));
});
