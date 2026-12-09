export type Book = {
  id: string;
  title: string;
  author: string;
  progress: number; // 0..1
  coverColor: string;
  lastReadAt?: string; // ISO date
  filePath?: string; // the copy of the EPUB kept inside the app
  coverUri?: string; // cover image taken from the EPUB
  lastCfi?: string; // where the reader stopped (EPUB location), to resume there
  fileHash?: string; // SHA-256 fingerprint, used to spot the same book imported twice
};

// Sample data only. Later this comes from SQLite.
export const sampleBooks: Book[] = [
  { id: '1', title: 'The Quiet Harbour', author: 'Nimali Perera', progress: 0.34, coverColor: '#7A2E8E', lastReadAt: '2026-12-04' },
  { id: '2', title: 'Letters from Galle', author: 'R. Fernando', progress: 0.62, coverColor: '#E8588A', lastReadAt: '2026-12-01' },
  { id: '3', title: 'A Study in Rain', author: 'M. Silva', progress: 0.08, coverColor: '#A05AB5', lastReadAt: '2026-11-20' },
  { id: '4', title: 'The Tea Estate', author: 'S. Jayawardena', progress: 0, coverColor: '#5E2A6E' },
];
