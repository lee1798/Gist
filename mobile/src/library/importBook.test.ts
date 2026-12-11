import JSZip from 'jszip';
import { createHash } from 'crypto';
import { readEpubMetaFromBase64, NotAnEpubError } from './epubMeta';
import { ImportDeps, ImportError, importEpub, titleFromFileName } from './importBook';

const container = `<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
const opf = (extra = '', manifest = '') => `<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:title>Tom &amp; Jerry’s Tea</dc:title><dc:creator opf:role="aut">N. Perera</dc:creator>${extra}</metadata>
<manifest>${manifest}</manifest></package>`;

async function makeEpub(opfXml: string, files: Record<string, string> = {}): Promise<string> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file('META-INF/container.xml', container);
  zip.file('OEBPS/content.opf', opfXml);
  for (const [k, v] of Object.entries(files)) zip.file(k, v, { base64: true });
  return zip.generateAsync({ type: 'base64' });
}

const PNG = 'iVBORw0KGgo='; // not a real picture, enough to check it is carried through

describe('readEpubMetaFromBase64', () => {
  it('reads title and author and decodes XML entities', async () => {
    const m = await readEpubMetaFromBase64(await makeEpub(opf()));
    expect(m.title).toBe('Tom & Jerry’s Tea');
    expect(m.author).toBe('N. Perera');
    expect(m.cover).toBeUndefined();
  });

  it('falls back when title and author are missing', async () => {
    const m = await readEpubMetaFromBase64(await makeEpub('<package><metadata></metadata><manifest></manifest></package>'), 'My file');
    expect(m).toEqual({ title: 'My file', author: 'Unknown author' });
  });

  it('finds an EPUB 3 cover (properties="cover-image")', async () => {
    const b64 = await makeEpub(opf('', '<item id="c" href="images/cover.png" media-type="image/png" properties="cover-image"/>'), { 'OEBPS/images/cover.png': PNG });
    const m = await readEpubMetaFromBase64(b64);
    expect(m.cover?.ext).toBe('png');
    expect(m.cover?.base64).toBe(PNG);
  });

  it('finds an EPUB 2 cover (meta name="cover") when attributes are in another order', async () => {
    const b64 = await makeEpub(opf('<meta content="img1" name="cover"/>', '<item media-type="image/jpeg" href="../cover%20pic.jpg" id="img1"/>'), { 'cover pic.jpg': PNG });
    const m = await readEpubMetaFromBase64(b64);
    expect(m.cover?.ext).toBe('jpg');
  });

  it('ignores a cover that points to a missing file', async () => {
    const m = await readEpubMetaFromBase64(await makeEpub(opf('', '<item id="cover" href="nope.png" media-type="image/png"/>')));
    expect(m.cover).toBeUndefined();
  });

  it('rejects a zip that is not an EPUB, and text that is not a zip', async () => {
    const zip = new JSZip();
    zip.file('hello.txt', 'hi');
    await expect(readEpubMetaFromBase64(await zip.generateAsync({ type: 'base64' }))).rejects.toBeInstanceOf(NotAnEpubError);
    await expect(readEpubMetaFromBase64('not a zip at all')).rejects.toBeInstanceOf(NotAnEpubError);
  });
});

describe('importEpub', () => {
  const sha = async (t: string) => createHash('sha256').update(t).digest('hex');
  function deps(base64: string, over: Partial<ImportDeps> = {}): ImportDeps & { copied: string[] } {
    const copied: string[] = [];
    return {
      copied,
      readBase64: async () => base64,
      sha256: sha,
      copyBook: async (_u, id) => {
        copied.push(id);
        return `file:///books/${id}.epub`;
      },
      saveCover: async (id, ext) => `file:///covers/${id}.${ext}`,
      ...over,
    };
  }

  it('adds a book with metadata, copy path, cover and hash', async () => {
    const b64 = await makeEpub(opf('', '<item id="c" href="c.png" media-type="image/png" properties="cover-image"/>'), { 'OEBPS/c.png': PNG });
    const r = await importEpub({ uri: 'file:///cache/x.epub', name: 'x.epub' }, [], deps(b64));
    expect(r.status).toBe('added');
    expect(r.book).toMatchObject({ title: 'Tom & Jerry’s Tea', author: 'N. Perera', progress: 0 });
    expect(r.book.id).toMatch(/^bk-[0-9a-f]{16}$/);
    expect(r.book.filePath).toBe(`file:///books/${r.book.id}.epub`);
    expect(r.book.coverUri).toBe(`file:///covers/${r.book.id}.png`);
    expect(r.book.fileHash).toHaveLength(64);
  });

  it('imports a big book (17 MB) in pieces, never reading it whole', async () => {
    const zip = new JSZip();
    zip.file('mimetype', 'application/epub+zip');
    zip.file('META-INF/container.xml', container);
    zip.file('OEBPS/content.opf', opf('', '<item id="c" href="c.png" media-type="image/png" properties="cover-image"/>'));
    zip.file('OEBPS/c.png', PNG, { base64: true });
    zip.file('OEBPS/huge.bin', new Uint8Array(17 * 1024 * 1024).map((_, i) => (i * 13) % 251), { compression: 'STORE' });
    const bytes = new Uint8Array(await zip.generateAsync({ type: 'uint8array', compression: 'STORE' }));
    const whole = jest.fn();
    const seen: string[] = [];
    const d = deps('', {
      readBase64: whole,
      sha256: async (t) => (seen.push(t.slice(0, 4)), sha(t)),
      fileSize: async () => bytes.length,
      readRange: async (_u, o, l) => bytes.slice(o, o + l),
    });
    const r = await importEpub({ uri: 'u', name: 'big.epub' }, [], d);
    expect(whole).not.toHaveBeenCalled();
    expect(seen[0]).toBe('big:');
    expect(r.book).toMatchObject({ title: 'Tom & Jerry’s Tea', author: 'N. Perera' });
    expect(r.book.coverUri).toBe(`file:///covers/${r.book.id}.png`);
    // the same file gives the same id again (needed for sync between phones)
    const again = await importEpub({ uri: 'u', name: 'other-name.epub' }, [], d);
    expect(again.book.id).toBe(r.book.id);
  });

  it('reports its steps in order, and stops cleanly when cancelled', async () => {
    const b64 = await makeEpub(opf());
    const steps: number[] = [];
    await importEpub({ uri: 'u', name: 'a.epub' }, [], deps(b64), { onStep: (n) => steps.push(n) });
    expect(steps).toEqual([1, 2, 3, 4]);

    const d = deps(b64);
    let stop = false;
    await expect(
      importEpub({ uri: 'u', name: 'b.epub' }, [], d, { onStep: (n) => { if (n === 2) stop = true; }, isCancelled: () => stop }),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(d.copied).toHaveLength(0); // nothing was saved
  });

  it('reports a duplicate and copies nothing', async () => {
    const b64 = await makeEpub(opf());
    const d = deps(b64);
    const first = await importEpub({ uri: 'u', name: 'a.epub' }, [], d);
    const second = await importEpub({ uri: 'u', name: 'renamed.epub' }, [first.book], d);
    expect(second.status).toBe('duplicate');
    expect(d.copied).toHaveLength(1);
  });

  it('rejects a file that is not .epub before reading it', async () => {
    const read = jest.fn();
    await expect(importEpub({ uri: 'u', name: 'notes.pdf' }, [], deps('', { readBase64: read }))).rejects.toMatchObject({ code: 'not-epub' });
    expect(read).not.toHaveBeenCalled();
  });

  it('rejects a broken .epub without copying it', async () => {
    const d = deps('this is not base64 zip data');
    await expect(importEpub({ uri: 'u', name: 'bad.epub' }, [], d)).rejects.toMatchObject({ code: 'not-epub' });
    expect(d.copied).toHaveLength(0);
  });

  it('reports an unreadable file', async () => {
    const d = deps('', { readBase64: async () => { throw new Error('denied'); } });
    await expect(importEpub({ uri: 'u', name: 'a.epub' }, [], d)).rejects.toBeInstanceOf(ImportError);
  });

  it('still adds the book when saving the cover fails', async () => {
    const b64 = await makeEpub(opf('', '<item id="c" href="c.png" media-type="image/png" properties="cover-image"/>'), { 'OEBPS/c.png': PNG });
    const r = await importEpub({ uri: 'u', name: 'a.epub' }, [], deps(b64, { saveCover: async () => { throw new Error('disk full'); } }));
    expect(r.status).toBe('added');
    expect(r.book.coverUri).toBeUndefined();
  });

  it('makes a readable title from a file name', () => {
    expect(titleFromFileName('the_quiet-harbour.EPUB')).toBe('the quiet harbour');
  });

  it('refuses a different file when a specific book is expected, before copying it', async () => {
    const d = deps(await makeEpub(opf()));
    await expect(importEpub({ uri: 'u', name: 'a.epub' }, [], d, { expectId: 'bk-0000000000000000' })).rejects.toMatchObject({ code: 'wrong-file' });
    expect(d.copied).toHaveLength(0);
  });
  it('accepts the file that matches the expected book', async () => {
    const b64 = await makeEpub(opf());
    const first = await importEpub({ uri: 'u', name: 'a.epub' }, [], deps(b64));
    const again = await importEpub({ uri: 'u', name: 'b.epub' }, [], deps(b64), { expectId: first.book.id });
    expect(again.status).toBe('added');
    expect(again.book.id).toBe(first.book.id);
  });
});
