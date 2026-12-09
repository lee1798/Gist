import { libraryReducer } from './reducer';
import { Book } from '../data/sampleBooks';

const book = (id: string, progress = 0.2): Book => ({ id, title: `Book ${id}`, author: 'A', progress, coverColor: '#000' });

describe('libraryReducer', () => {
  it('adds a book once', () => {
    let b = libraryReducer([], { type: 'add', book: book('1') });
    b = libraryReducer(b, { type: 'add', book: book('1') });
    expect(b).toHaveLength(1);
  });
  it('removes a book', () => {
    expect(libraryReducer([book('1'), book('2')], { type: 'remove', id: '1' }).map((x) => x.id)).toEqual(['2']);
  });
  it('marks a book as finished', () => {
    const b = libraryReducer([book('1')], { type: 'markFinished', id: '1', today: '2026-12-05' });
    expect(b[0]).toMatchObject({ progress: 1, lastReadAt: '2026-12-05' });
  });
  it('saves reading progress and where to resume', () => {
    const b = libraryReducer([book('1', 0)], { type: 'setProgress', id: '1', progress: 0.4, cfi: 'epubcfi(/6/8)', today: '2026-12-08' });
    expect(b[0]).toMatchObject({ progress: 0.4, lastCfi: 'epubcfi(/6/8)', lastReadAt: '2026-12-08' });
  });
  it('keeps progress between 0 and 1', () => {
    expect(libraryReducer([book('1')], { type: 'setProgress', id: '1', progress: 1.7, today: 'x' })[0].progress).toBe(1);
    expect(libraryReducer([book('1')], { type: 'setProgress', id: '1', progress: -1, today: 'x' })[0].progress).toBe(0);
  });
  it('returns the same list when nothing changed, and ignores unknown books', () => {
    const list = libraryReducer([book('1', 0)], { type: 'setProgress', id: '1', progress: 0.4, cfi: 'c', today: 'd' });
    expect(libraryReducer(list, { type: 'setProgress', id: '1', progress: 0.4, cfi: 'c', today: 'd' })).toBe(list);
    expect(libraryReducer(list, { type: 'setProgress', id: 'nope', progress: 0.9, today: 'd' })).toBe(list);
  });

  it('adding the file of a placeholder keeps the reading place and adds the file', () => {
    const placeholder = { id: 'bk-1', title: 'Old', author: 'A', progress: 0.4, coverColor: '#111111', fileHash: 'h', lastCfi: 'c', lastReadAt: '2026-12-01' };
    const added = { id: 'bk-1', title: 'Title', author: 'Auth', progress: 0, coverColor: '#222222', filePath: 'file:///b.epub', coverUri: 'file:///c.png', fileHash: 'h' };
    const out = libraryReducer([placeholder], { type: 'add', book: added });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ title: 'Title', filePath: 'file:///b.epub', coverUri: 'file:///c.png', progress: 0.4, lastCfi: 'c', lastReadAt: '2026-12-01' });
  });
  it('adding a book that is already here with its file changes nothing', () => {
    const here = [{ id: 'bk-1', title: 'T', author: 'A', progress: 0.2, coverColor: '#111111', filePath: 'file:///b.epub', fileHash: 'h' }];
    expect(libraryReducer(here, { type: 'add', book: { ...here[0], progress: 0 } })).toBe(here);
  });
});
