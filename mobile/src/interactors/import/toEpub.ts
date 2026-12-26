import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Pulls plain paragraphs out of FB2 or DOCX, as text with blank lines between them. */
export function extractText(ext: string, bytes: Uint8Array): Uint8Array {
  let xml: string;
  if (ext === 'docx') {
    const doc = unzipSync(bytes, { filter: (f) => f.name === 'word/document.xml' && f.originalSize < 50_000_000 })['word/document.xml'];
    if (!doc) throw new Error('not a DOCX');
    xml = strFromU8(doc).replace(/<\/w:p>/g, '\n\n').replace(/<w:(tab|br)\b[^>]*>/g, ' ');
  } else {
    const head = strFromU8(bytes.slice(0, 200), true);
    if (/encoding=["'](?!utf-8)/i.test(head)) throw new Error('unsupported encoding');
    const all = strFromU8(bytes);
    if (!all.includes('<FictionBook')) throw new Error('not FB2');
    xml = all.replace(/<(description|binary)\b[\s\S]*?<\/\1>/g, '').replace(/<\/(p|v|subtitle)>/g, '\n\n');
  }
  const text = xml
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  if (!text.trim()) throw new Error('empty');
  return strToU8(text);
}

/** Wraps TXT or HTML as a one-chapter EPUB, so the existing reader can open it. UTF-8 only. */
export function toEpub(title: string, bytes: Uint8Array, isHtml: boolean): Uint8Array {
  let text = strFromU8(bytes);
  if (isHtml) {
    // Keeps the words and paragraph breaks; drops scripts, styles and all markup.
    text = text
      .replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, '')
      .replace(/<\/(p|div|h\d|li|tr)>|<br\s*\/?>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  }
  const body = text.split(/\r?\n\s*\r?\n/).filter((p) => p.trim()).map((p) => `<p>${escape(p.trim())}</p>`).join('\n');
  const t = escape(title);
  const x = (s: string) => strToU8(`<?xml version="1.0" encoding="utf-8"?>\n${s}`);
  // A fixed date, so the same source file always gives the same bytes and is spotted as a duplicate.
  return zipSync({
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': x('<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
    'book.opf': x(`<package version="3.0" xmlns="http://www.idpf.org/2007/opf" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${t}-${bytes.length}</dc:identifier><dc:title>${t}</dc:title><dc:language>und</dc:language><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c" href="c.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c"/></spine></package>`),
    'nav.xhtml': x(`<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${t}</title></head><body><nav epub:type="toc"><ol><li><a href="c.xhtml">${t}</a></li></ol></nav></body></html>`),
    'c.xhtml': x(`<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${t}</title></head><body>${body}</body></html>`),
  }, { mtime: '2000-01-01T00:00:00' });
}
