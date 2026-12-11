import { inflateSync } from 'fflate';

/**
 * Reads single files out of a big zip (an EPUB) WITHOUT loading the whole zip into memory.
 * It only asks for small byte ranges: the zip's directory at the end, then the one file wanted.
 * The caller says how to read a range (from the phone's storage, or through the app from inside the reader page).
 */
export type RangeReader = {
  size: number;
  read(offset: number, length: number): Promise<Uint8Array>;
};

export type ZipEntry = { name: string; method: number; compressedSize: number; size: number; headerOffset: number };

export class BadZipError extends Error {
  constructor(message = 'Not a zip file') {
    super(message);
    this.name = 'BadZipError';
  }
}

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const decodeName = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  try {
    return decodeURIComponent(escape(s)); // names are UTF-8
  } catch {
    return s;
  }
};

export type LazyZip = {
  names: string[];
  has(name: string): boolean;
  size(name: string): number;
  read(name: string): Promise<Uint8Array>;
};

export async function openLazyZip(reader: RangeReader): Promise<LazyZip> {
  if (reader.size < 22) throw new BadZipError();

  // 1. The "end of central directory" record sits in the last bytes of the file.
  const tailLen = Math.min(reader.size, 65557);
  const tail = await reader.read(reader.size - tailLen, tailLen);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (u32(tail, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new BadZipError();
  const count = u16(tail, eocd + 10);
  const cdSize = u32(tail, eocd + 12);
  const cdOffset = u32(tail, eocd + 16);
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new BadZipError('Zip64 files are not supported');
  if (cdOffset + cdSize > reader.size) throw new BadZipError();

  // 2. The directory lists every file with where it starts.
  const cd = await reader.read(cdOffset, cdSize);
  const entries = new Map<string, ZipEntry>();
  let p = 0;
  while (p + 46 <= cd.length && u32(cd, p) === 0x02014b50) {
    const method = u16(cd, p + 10);
    const compressedSize = u32(cd, p + 20);
    const size = u32(cd, p + 24);
    const nameLen = u16(cd, p + 28);
    const extraLen = u16(cd, p + 30);
    const commentLen = u16(cd, p + 32);
    const headerOffset = u32(cd, p + 42);
    const name = decodeName(cd.subarray(p + 46, p + 46 + nameLen));
    entries.set(name, { name, method, compressedSize, size, headerOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  if (entries.size === 0) throw new BadZipError();

  const get = (name: string) => {
    const e = entries.get(name);
    if (!e) throw new Error(`Not in the zip: ${name}`);
    return e;
  };

  return {
    names: [...entries.keys()],
    has: (name) => entries.has(name),
    size: (name) => get(name).size,
    async read(name) {
      const e = get(name);
      // The local header repeats the name and extra field with its own lengths, so read it first.
      const head = await reader.read(e.headerOffset, 30);
      if (u32(head, 0) !== 0x04034b50) throw new BadZipError('Damaged zip entry');
      const start = e.headerOffset + 30 + u16(head, 26) + u16(head, 28);
      const data = await reader.read(start, e.compressedSize);
      if (e.method === 0) return data;
      if (e.method === 8) return inflateSync(data, { out: new Uint8Array(e.size) });
      throw new BadZipError(`Unsupported zip method ${e.method}`);
    },
  };
}

/** A RangeReader over bytes already in memory (used in tests). */
export const memoryReader = (bytes: Uint8Array): RangeReader => ({
  size: bytes.length,
  read: async (offset, length) => bytes.subarray(offset, offset + length),
});
