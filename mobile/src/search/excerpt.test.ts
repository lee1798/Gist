import { centerExcerpt } from './excerpt';

describe('centerExcerpt', () => {
  it('keeps a short text as it is, with spaces tidied', () => {
    expect(centerExcerpt('  The  harbour\nwas quiet. ', 'harbour')).toBe('The harbour was quiet.');
  });
  it('cuts a long text around the match and adds … on both sides', () => {
    const text = 'a'.repeat(200) + ' harbour ' + 'b'.repeat(200);
    const out = centerExcerpt(text, 'harbour', 20);
    expect(out.startsWith('…')).toBe(true);
    expect(out.endsWith('…')).toBe(true);
    expect(out).toContain('harbour');
    expect(out.length).toBeLessThan(60);
  });
  it('has no … on the side where the text really starts', () => {
    const out = centerExcerpt('Harbour ' + 'x'.repeat(300), 'harbour', 20);
    expect(out.startsWith('…')).toBe(false);
    expect(out.endsWith('…')).toBe(true);
  });
  it('matches without caring about capital letters', () => {
    expect(centerExcerpt('x'.repeat(100) + ' LAMP ' + 'y'.repeat(100), 'lamp', 10)).toContain('LAMP');
  });
  it('shortens from the start when the query is not found', () => {
    expect(centerExcerpt('z'.repeat(300), 'nope', 10)).toBe('z'.repeat(20) + '…');
  });
});
