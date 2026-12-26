import { unzipSync } from 'fflate';
import { extensionOf } from './fileTypes';

export type Entry = { uri: string; name: string; size: number; isDirectory: boolean };

/** Everything that touches the phone or the library, so the rules below run in tests. */
export type ImportPorts = {
  list: (folderUri: string) => Promise<Entry[]>;
  read: (uri: string) => Promise<Uint8Array>;
  freeSpace: () => Promise<number>;
  isDuplicate: (baseName: string, size: number) => Promise<boolean>;
  /** Saves one book. Throws if the file is damaged. */
  save: (name: string, bytes: Uint8Array) => Promise<void | 'duplicate'>;
};

export type ImportError = 'failed' | 'duplicate' | 'unsupported-rar' | 'unsupported' | 'damaged' | 'no-space';
export type ImportSummary = { added: number; errors: { name: string; reason: ImportError }[] };

const MAX_ARCHIVE_DEPTH = 3;
const MAX_UNPACKED_BYTES = 200_000_000;

export function priority(path: string): number {
  if (/(index|main)\.html?$/i.test(path)) return 2000;
  const scores: Record<string, number> = { fb2: 7000, fb3: 6000, epub: 5000, mobi: 5000, azw: 5000, azw3: 5000, htm: 100, html: 100, doc: 100, docx: 100, odt: 100, rtf: 100, prc: 100, txt: 50 };
  return scores[extensionOf(path)] ?? 0;
}

const baseName = (name: string) => name.replace(/\.[^.]*$/, '');

/** Walks folders picked by the reader. An unreadable folder is skipped, not fatal. */
export async function collectFiles(picked: Entry[], wanted: ReadonlySet<string>, list: ImportPorts['list']): Promise<Entry[]> {
  const found = new Map<string, Entry>();
  const queue = [...picked];
  const seen = new Set<string>();
  while (queue.length) {
    const entry = queue.pop()!;
    if (seen.has(entry.uri)) continue;
    seen.add(entry.uri);
    if (entry.isDirectory) {
      try {
        queue.push(...(await list(entry.uri)));
      } catch {
        continue;
      }
    } else if (wanted.has(extensionOf(entry.name))) {
      found.set(entry.uri, entry);
    }
  }
  return [...found.values()];
}

export async function importBooks(
  picked: Entry[],
  filters: ReadonlySet<string>,
  readable: ReadonlySet<string>,
  ports: ImportPorts,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<ImportSummary> {
  const files = await collectFiles(picked, filters, ports.list);
  const summary: ImportSummary = { added: 0, errors: [] };
  const fail = (name: string, reason: ImportError) => summary.errors.push({ name, reason });

  async function addOne(name: string, bytes: Uint8Array, depth: number): Promise<void> {
    const ext = extensionOf(name);
    if (ext === 'rar') return void fail(name, 'unsupported-rar');
    if (ext === 'zip') {
      if (depth >= MAX_ARCHIVE_DEPTH) return void fail(name, 'unsupported');
      let inside: Record<string, Uint8Array>;
      let total = 0;
      try {
        // Sizes are checked before inflating, which stops zip bombs.
        inside = unzipSync(bytes, {
          filter: (f) => {
            const keep = filters.has(extensionOf(f.name));
            if (keep) total += f.originalSize;
            return keep && total <= MAX_UNPACKED_BYTES;
          },
        });
      } catch {
        return void fail(name, 'damaged');
      }
      if (total > MAX_UNPACKED_BYTES) return void fail(name, 'no-space');
      // Most likely "real book" first, so it is the first one added.
      const entries = Object.entries(inside).sort(([a], [b]) => priority(b) - priority(a));
      if (!entries.length) return void fail(name, 'unsupported');
      for (const [path, data] of entries) await addOne(path.split('/').pop()!, data, depth + 1);
      return;
    }
    if (!readable.has(ext)) return void fail(name, 'unsupported');
    if (!bytes.length) return void fail(name, 'failed');
    if (await ports.isDuplicate(baseName(name), bytes.length)) return void fail(name, 'duplicate');
    try {
      if ((await ports.save(name, bytes)) === 'duplicate') fail(name, 'duplicate');
      else summary.added += 1;
    } catch {
      fail(name, 'damaged');
    }
  }

  onProgress(0, files.length);
  for (const [i, file] of files.entries()) {
    try {
      if ((await ports.freeSpace()) < file.size) fail(file.name, 'no-space');
      else await addOne(file.name, await ports.read(file.uri), 0);
    } catch {
      fail(file.name, 'failed');
    }
    onProgress(i + 1, files.length);
  }
  return summary;
}

export const percent = (done: number, total: number) => (total ? Math.round((done * 100) / total) : 0);

export function summaryMessage({ added, errors }: ImportSummary): string {
  const head = added ? `Added ${added} ${added === 1 ? 'book' : 'books'}.` : 'No files were added.';
  const dupes = errors.filter((e) => e.reason === 'duplicate').length;
  const other = errors.length - dupes;
  return [head, dupes && `${dupes} already in your library.`, other && `${other} couldn’t be added.`].filter(Boolean).join(' ');
}
