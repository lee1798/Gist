import JSZip from 'jszip';
import { BadZipError, memoryReader, openLazyZip } from './lazyZip';

async function makeZip(compression: 'DEFLATE' | 'STORE') {
  const z = new JSZip();
  z.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  z.file('META-INF/container.xml', '<container>' + 'x'.repeat(500) + '</container>');
  z.file('OEBPS/ünï.xhtml', '<p>' + 'hello '.repeat(300) + '</p>');
  z.file('OEBPS/img.bin', new Uint8Array(Array.from({ length: 4000 }, (_, i) => (i * 7) % 256)));
  return new Uint8Array(await z.generateAsync({ type: 'uint8array', compression }));
}

describe('lazyZip', () => {
  for (const mode of ['DEFLATE', 'STORE'] as const) {
    it(`lists and reads files (${mode})`, async () => {
      const zip = await openLazyZip(memoryReader(await makeZip(mode)));
      expect(zip.names).toEqual(expect.arrayContaining(['mimetype', 'META-INF/container.xml', 'OEBPS/ünï.xhtml', 'OEBPS/img.bin']));
      expect(new TextDecoder().decode(await zip.read('mimetype'))).toBe('application/epub+zip');
      expect(new TextDecoder().decode(await zip.read('OEBPS/ünï.xhtml'))).toBe('<p>' + 'hello '.repeat(300) + '</p>');
      const img = await zip.read('OEBPS/img.bin');
      expect(img.length).toBe(4000);
      expect(img[10]).toBe(70);
    });
  }

  it('only reads small ranges, never the whole file', async () => {
    const z = new JSZip();
    z.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
    z.file('big.bin', new Uint8Array(400_000).map((_, i) => (i * 31) % 251), { compression: 'STORE' });
    const bytes = new Uint8Array(await z.generateAsync({ type: 'uint8array' }));
    const reads: number[] = [];
    const reader = { size: bytes.length, read: async (o: number, l: number) => (reads.push(l), bytes.subarray(o, o + l)) };
    const zip = await openLazyZip(reader);
    await zip.read('mimetype');
    expect(Math.max(...reads)).toBeLessThan(70_000); // the 400 KB file was never read
  });

  it('rejects things that are not zips', async () => {
    await expect(openLazyZip(memoryReader(new Uint8Array(100)))).rejects.toBeInstanceOf(BadZipError);
    await expect(openLazyZip(memoryReader(new Uint8Array(5)))).rejects.toBeInstanceOf(BadZipError);
  });

  it('says clearly when a file is missing', async () => {
    const zip = await openLazyZip(memoryReader(await makeZip('DEFLATE')));
    await expect(zip.read('nope.txt')).rejects.toThrow('Not in the zip');
    expect(zip.has('nope.txt')).toBe(false);
  });
});
