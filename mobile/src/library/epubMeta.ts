import JSZip from 'jszip';
import { bytesToBase64 } from './base64';
import { LazyZip } from './lazyZip';

export type EpubCover = { base64: string; ext: 'jpg' | 'png' | 'gif' | 'webp' };
export type EpubMeta = { title: string; author: string; cover?: EpubCover };

export class NotAnEpubError extends Error {
  constructor() {
    super('This file is not a valid EPUB');
    this.name = 'NotAnEpubError';
  }
}

const unescapeXml = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) out[m[1]] = m[2] ?? m[3];
  return out;
}

const tagsNamed = (xml: string, name: string) => xml.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];

function firstText(xml: string, name: string): string | undefined {
  const m = xml.match(new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${name}>`));
  const t = m ? unescapeXml(m[1]) : '';
  return t || undefined;
}

function resolvePath(baseDir: string, href: string): string {
  const parts = (baseDir + decodeURIComponent(href.split('#')[0])).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (p === '..') out.pop();
    else if (p !== '.' && p !== '') out.push(p);
  }
  return out.join('/');
}

const extFor = (mediaType: string): EpubCover['ext'] | null =>
  mediaType === 'image/jpeg' || mediaType === 'image/jpg' ? 'jpg'
  : mediaType === 'image/png' ? 'png'
  : mediaType === 'image/gif' ? 'gif'
  : mediaType === 'image/webp' ? 'webp'
  : null;

/** Where the files of an EPUB can be read from: a zip held in memory, or a big zip read in pieces. */
type Source = { text(name: string): Promise<string | undefined>; base64(name: string): Promise<string | undefined> };

/** Reads title, author and cover from an opened EPUB (a zip file). */
export function readEpubMeta(zip: JSZip, fallbackTitle = 'Untitled'): Promise<EpubMeta> {
  return readMeta({ text: async (n) => zip.file(n)?.async('string'), base64: async (n) => zip.file(n)?.async('base64') }, fallbackTitle);
}

/** The same, for a big EPUB read in pieces. Only the few files needed are read. */
export function readEpubMetaFromLazyZip(zip: LazyZip, fallbackTitle = 'Untitled'): Promise<EpubMeta> {
  const dec = new TextDecoder();
  return readMeta(
    {
      text: async (n) => (zip.has(n) ? dec.decode(await zip.read(n)) : undefined),
      base64: async (n) => (zip.has(n) ? bytesToBase64(await zip.read(n)) : undefined),
    },
    fallbackTitle,
  );
}

async function readMeta(zip: Source, fallbackTitle: string): Promise<EpubMeta> {
  const container = await zip.text('META-INF/container.xml');
  if (!container) throw new NotAnEpubError();
  const opfPath = tagsNamed(container, 'rootfile').map(attrs).find((a) => a['full-path'])?.['full-path'];
  if (!opfPath) throw new NotAnEpubError();
  const opf = await zip.text(opfPath);
  if (!opf) throw new NotAnEpubError();

  const title = firstText(opf, 'title') ?? fallbackTitle;
  const author = firstText(opf, 'creator') ?? 'Unknown author';

  // Find the cover: EPUB 3 marks it with properties="cover-image"; EPUB 2 uses <meta name="cover" content="item-id">.
  const items = tagsNamed(opf, 'item').map(attrs);
  const metaCoverId = tagsNamed(opf, 'meta').map(attrs).find((a) => a.name === 'cover')?.content;
  const item =
    items.find((i) => (i.properties ?? '').split(/\s+/).includes('cover-image')) ??
    items.find((i) => metaCoverId && i.id === metaCoverId) ??
    items.find((i) => /^cover(-image)?$/i.test(i.id ?? '') && (i['media-type'] ?? '').startsWith('image/'));

  let cover: EpubCover | undefined;
  const ext = item ? extFor(item['media-type'] ?? '') : null;
  if (item?.href && ext) {
    const dir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    const data = await zip.base64(resolvePath(dir, item.href));
    if (data) cover = { base64: data, ext };
  }
  return { title, author, ...(cover ? { cover } : {}) };
}

export async function readEpubMetaFromBase64(base64: string, fallbackTitle?: string): Promise<EpubMeta> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(base64, { base64: true });
  } catch {
    throw new NotAnEpubError();
  }
  return readEpubMeta(zip, fallbackTitle);
}
