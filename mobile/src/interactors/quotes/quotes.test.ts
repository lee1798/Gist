import type { Highlight } from '../../annotations/reducer';
import type { Book } from '../../data/sampleBooks';
import { buildQuotes, cannotOpenMessage, filterQuotes, jumpParams, quoteBooks, quotesCountLabel, quotesToText, quoteShareText, UNKNOWN_BOOK } from './quotes';

const book = (id: string, o: Partial<Book> = {}): Book => ({ id, title: `Title ${id}`, author: `Author ${id}`, progress: 0.3, coverColor: '#000', filePath: `f${id}`, ...o });
const hl = (id: string, bookId: string, o: Partial<Highlight> = {}): Highlight => ({ id, bookId, locationKey: `cfi-${id}`, text: `text ${id}`, color: '#F9B4CC', label: 'Ch', createdAt: '2026-12-01', ...o });
const books = [book('a'), book('b'), book('m', { filePath: undefined, fileHash: 'h' })];

describe('buildQuotes', () => {
  it('joins each highlight with its book, newest first, ties by id', () => {
    const items = buildQuotes([hl('1', 'a', { createdAt: '2026-12-01' }), hl('2', 'b', { createdAt: '2026-12-09' }), hl('0', 'a', { createdAt: '2026-12-01' })], books);
    expect(items.map((i) => i.id)).toEqual(['2', '0', '1']);
    expect(items[0]).toMatchObject({ bookTitle: 'Title b', bookAuthor: 'Author b', text: 'text 2', canOpen: true, locationKey: 'cfi-2' });
  });
  it('cannot open a quote whose book file is on another phone', () => {
    expect(buildQuotes([hl('1', 'm')], books)[0].canOpen).toBe(false);
  });
  it('keeps a quote whose book was removed, as "Unknown book"', () => {
    const [i] = buildQuotes([hl('1', 'gone')], books);
    expect(i).toMatchObject({ bookTitle: UNKNOWN_BOOK, bookAuthor: '', canOpen: false });
  });
  it('carries the note and colour', () => {
    expect(buildQuotes([hl('1', 'a', { note: 'so true', color: '#abc' })], books)[0]).toMatchObject({ note: 'so true', color: '#abc' });
  });
  it('handles nothing', () => expect(buildQuotes([], books)).toEqual([]));
});

describe('filterQuotes', () => {
  const items = buildQuotes([hl('1', 'a', { text: 'The harbour was quiet' }), hl('2', 'b', { text: 'Rain fell', note: 'Remember the HARBOUR' }), hl('3', 'b', { text: 'Tea time' })], [book('a', { title: 'Sea Stories' }), book('b', { author: 'N. Perera' })]);
  it('shows everything for an empty search', () => {
    expect(filterQuotes(items, '', null)).toHaveLength(3);
    expect(filterQuotes(items, '   ', null)).toHaveLength(3);
  });
  it('searches the quote, the note, the title and the author, ignoring case', () => {
    expect(filterQuotes(items, 'harbour', null).map((i) => i.id).sort()).toEqual(['1', '2']);
    expect(filterQuotes(items, 'sea stories', null).map((i) => i.id)).toEqual(['1']);
    expect(filterQuotes(items, 'perera', null).map((i) => i.id).sort()).toEqual(['2', '3']);
  });
  it('filters by book, together with the search', () => {
    expect(filterQuotes(items, '', 'b')).toHaveLength(2);
    expect(filterQuotes(items, 'harbour', 'b').map((i) => i.id)).toEqual(['2']);
    expect(filterQuotes(items, 'nothing here', null)).toEqual([]);
  });
});

describe('helpers', () => {
  it('lists books with their quote counts, most first', () => {
    const items = buildQuotes([hl('1', 'a'), hl('2', 'b'), hl('3', 'b')], books);
    expect(quoteBooks(items)).toEqual([{ bookId: 'b', title: 'Title b', count: 2 }, { bookId: 'a', title: 'Title a', count: 1 }]);
    expect(quoteBooks([])).toEqual([]);
  });
  it('words the count', () => {
    expect(quotesCountLabel(1, 1)).toBe('1 quote');
    expect(quotesCountLabel(12, 12)).toBe('12 quotes');
    expect(quotesCountLabel(3, 12)).toBe('3 of 12 quotes');
    expect(quotesCountLabel(1, 2)).toBe('1 of 2 quotes');
    expect(quotesCountLabel(0, 0)).toBe('0 quotes');
  });
  it('shares one quote with its source and without the private note', () => {
    expect(quoteShareText({ text: 'Be quiet.', bookTitle: 'Tea', bookAuthor: 'A. Writer' })).toBe('“Be quiet.”\n— Tea, A. Writer');
    expect(quoteShareText({ text: 'Be quiet.', bookTitle: 'Tea', bookAuthor: '' })).toBe('“Be quiet.”\n— Tea');
    expect(quoteShareText({ text: 'Be quiet.', bookTitle: UNKNOWN_BOOK, bookAuthor: '' })).toBe('“Be quiet.”');
  });
});

describe('quotesToText', () => {
  it('groups by book A to Z, in the order the quotes were made, with notes', () => {
    const items = buildQuotes(
      [hl('1', 'b', { text: 'Second book, later', createdAt: '2026-12-05' }), hl('2', 'a', { text: 'First book', note: 'my note', createdAt: '2026-12-03' }), hl('3', 'b', { text: 'Second book, earlier', createdAt: '2026-12-02' })],
      [book('a', { title: 'Apple', author: 'Ann' }), book('b', { title: 'Banana', author: '' })],
    );
    expect(quotesToText(items, '2026-12-16')).toBe(
      [
        'Quotes from Gist',
        'Exported 2026-12-16',
        '',
        'Apple — Ann',
        '===========',
        '“First book”',
        'Note: my note',
        '(2026-12-03)',
        '',
        'Banana',
        '======',
        '“Second book, earlier”',
        '(2026-12-02)',
        '',
        '“Second book, later”',
        '(2026-12-05)',
        '',
      ].join('\n'),
    );
  });
  it('has just the heading when there is nothing', () => expect(quotesToText([], '2026-12-16')).toBe('Quotes from Gist\nExported 2026-12-16\n'));
});

describe('opening a quote', () => {
  it('jumps to an EPUB place or to a paragraph for old highlights', () => {
    expect(jumpParams('epubcfi(/6/4!/4/2)')).toEqual({ jumpToCfi: 'epubcfi(/6/4!/4/2)' });
    expect(jumpParams('12-3')).toEqual({ jumpToParagraph: 12 });
    expect(jumpParams('junk')).toEqual({ jumpToParagraph: 0 });
  });
  it('explains why a quote cannot be opened', () => {
    expect(cannotOpenMessage({ bookTitle: UNKNOWN_BOOK })).toBe('That book is no longer in your library.');
    expect(cannotOpenMessage({ bookTitle: 'Tea' })).toMatch(/file is not on this phone/);
  });
});
