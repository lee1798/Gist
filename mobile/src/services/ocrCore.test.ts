import { blocksToParagraphs } from './ocrCore';

describe('blocksToParagraphs', () => {
  it('joins lines of a block into one paragraph', () => {
    expect(blocksToParagraphs([{ text: 'The ferry left\nthe harbour' }])).toEqual(['The ferry left the harbour']);
  });
  it('repairs words split by a hyphen at the end of a line', () => {
    expect(blocksToParagraphs([{ text: 'the har-\nbour was quiet' }])).toEqual(['the harbour was quiet']);
  });
  it('drops empty blocks and blocks with no letters', () => {
    expect(blocksToParagraphs([{ text: '  ' }, { text: '12 • 34' }, { text: 'Hello there' }])).toEqual(['Hello there']);
  });
  it('returns [] when nothing is found', () => {
    expect(blocksToParagraphs([])).toEqual([]);
  });
});
