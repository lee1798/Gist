import { buildHighlight, highlightsForEngine, translatablePhrase } from './selection';

const sel = (text: string) => ({ text, cfi: 'epubcfi(/6/4!/4/2)' });

describe('translatablePhrase', () => {
  it('accepts one word', () => expect(translatablePhrase(sel('harbour'))).toBe('harbour'));
  it('keeps apostrophes and hyphens', () => {
    expect(translatablePhrase(sel("don't"))).toBe("don't");
    expect(translatablePhrase(sel('well-known'))).toBe('well-known');
    expect(translatablePhrase(sel('it’s'))).toBe('it’s');
  });
  it('trims and collapses spaces and line breaks', () => expect(translatablePhrase(sel('  quiet \n  harbour '))).toBe('quiet harbour'));
  it('accepts up to six words', () => expect(translatablePhrase(sel('one two three four five six'))).toBe('one two three four five six'));
  it('refuses seven words', () => expect(translatablePhrase(sel('one two three four five six seven'))).toBeNull());
  it('refuses digits, punctuation and other scripts', () => {
    expect(translatablePhrase(sel('chapter 3'))).toBeNull();
    expect(translatablePhrase(sel('hello, world'))).toBeNull();
    expect(translatablePhrase(sel('தமிழ்'))).toBeNull();
  });
  it('refuses empty text and no selection', () => {
    expect(translatablePhrase(sel('   '))).toBeNull();
    expect(translatablePhrase(null)).toBeNull();
  });
  it('refuses text longer than 80 characters even if it is a few words', () => {
    expect(translatablePhrase(sel(`${'a'.repeat(40)} ${'b'.repeat(41)}`))).toBeNull();
  });
});

describe('buildHighlight', () => {
  const base = { bookId: 'b1', selection: sel('a line'), color: '#F9B4CC', chapter: 'Chapter 2', today: '2026-12-15' };
  it('builds the highlight with the chapter as its label', () => {
    expect(buildHighlight({ ...base, note: 'nice' })).toEqual({ bookId: 'b1', locationKey: 'epubcfi(/6/4!/4/2)', text: 'a line', color: '#F9B4CC', note: 'nice', label: 'Chapter 2', createdAt: '2026-12-15' });
  });
  it('trims the note and treats a blank one as no note', () => {
    expect(buildHighlight({ ...base, note: '  hi  ' }).note).toBe('hi');
    expect(buildHighlight({ ...base, note: '   ' }).note).toBeUndefined();
  });
  it('falls back to "Highlight" when the chapter is empty or unknown', () => {
    expect(buildHighlight({ ...base, note: '', chapter: '' }).label).toBe('Highlight');
    expect(buildHighlight({ ...base, note: '', chapter: undefined }).label).toBe('Highlight');
  });
});

describe('highlightsForEngine', () => {
  const h = (id: string, bookId: string, color: string) => ({ id, bookId, locationKey: `cfi-${id}`, text: 't', color, label: 'l', createdAt: '2026-12-15' });
  it('keeps only this book and only what the engine needs', () => {
    expect(highlightsForEngine([h('1', 'a', 'red'), h('2', 'b', 'blue'), h('3', 'a', 'green')], 'a')).toEqual([
      { cfi: 'cfi-1', color: 'red' },
      { cfi: 'cfi-3', color: 'green' },
    ]);
  });
  it('is empty for a book without highlights', () => expect(highlightsForEngine([], 'a')).toEqual([]));
});
