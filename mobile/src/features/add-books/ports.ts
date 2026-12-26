import { Directory, File, Paths } from 'expo-file-system';
import { Book } from '../../data/sampleBooks';
import type { Entry, ImportPorts } from '../../interactors/import/importBooks';
import { extractText, toEpub } from '../../interactors/import/toEpub';
import { importCandidates } from '../../interactors/library/importing';
import { fileDeps } from '../../library/fileStore';
import { importEpub } from '../../library/importBook';

export const toEntry = (item: File | Directory): Entry => ({
  uri: item.uri,
  name: item.name,
  size: item instanceof File ? item.size ?? 0 : 0,
  isDirectory: item instanceof Directory,
});

/** Feeds found files into Gist's own library, through the same import as "Import from phone". */
export function makePorts(existing: Book[], add: (book: Book) => void): ImportPorts {
  let books = existing;
  return {
    list: async (uri) => new Directory(uri).list().map(toEntry),
    read: (uri) => new File(uri).bytes(),
    freeSpace: async () => Paths.availableDiskSpace,
    isDuplicate: async () => false, // importEpub compares the file's contents instead
    save: async (name, bytes) => {
      const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
      const title = name.slice(0, name.lastIndexOf('.'));
      const data = ext === 'epub' ? bytes : toEpub(title, ext === 'fb2' || ext === 'docx' ? extractText(ext, bytes) : bytes, ext === 'htm' || ext === 'html');
      const temp = new File(Paths.cache, 'adding.epub');
      temp.write(data);
      try {
        const out = await importEpub({ uri: temp.uri, name: `${title}.epub` }, importCandidates(books), fileDeps);
        if (out.status === 'duplicate') return 'duplicate';
        books = [...books, out.book];
        add(out.book);
      } finally {
        if (temp.exists) temp.delete();
      }
    },
  };
}
