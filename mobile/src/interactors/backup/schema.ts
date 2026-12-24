import { z } from 'zod';

/** Written into every backup file so a stranger's file or a future format is recognised. */
export const BACKUP_KIND = 'gist-backup';
/** Raise this when the file layout changes in a way an old app cannot read. */
export const BACKUP_VERSION = 1;

const text = z.string();
const day = z.string();
const unit = z.number().min(0).max(1);

const book = z.object({
  id: text.min(1),
  title: text,
  author: text,
  progress: unit,
  coverColor: text,
  lastReadAt: day.optional(),
  fileHash: text.optional(),
  lastCfi: text.optional(),
});

const card = z.object({
  id: text.min(1),
  word: text.min(1),
  translation: text,
  meaning: text,
  sentence: text.optional(),
  book: text.optional(),
  easeFactor: z.number(),
  intervalDays: z.number(),
  repetitions: z.number(),
  dueDate: day,
  createdAt: text,
  updatedAt: text,
});

const highlight = z.object({ id: text.min(1), bookId: text.min(1), locationKey: text, text, color: text, note: text.optional(), label: text, createdAt: text });
const bookmark = z.object({ id: text.min(1), bookId: text.min(1), locationKey: text, label: text, excerpt: text, createdAt: text });

export const backupSchema = z.object({
  kind: z.literal(BACKUP_KIND),
  version: z.number().int().min(1),
  createdAt: text,
  appVersion: text.optional(),
  books: z.array(book),
  cards: z.array(card),
  reviewDates: z.array(day),
  highlights: z.array(highlight),
  bookmarks: z.array(bookmark),
  /** Reading time and pages per day. Optional, so backups made before statistics existed still restore. */
  readingDays: z.array(z.object({ day: day, seconds: z.number().min(0), pages: z.number().min(0) })).optional(),
  /** Shelves with the ids of their books. Optional, so older backup files still restore. */
  shelves: z.array(z.object({ id: text.min(1), name: text.min(1), bookIds: z.array(text) })).optional(),
  // Checked value by value when restoring (see sanitizeSettings), so an odd value can never break the reader.
  readerSettings: z.record(z.string(), z.unknown()).optional(),
});

export type Backup = z.infer<typeof backupSchema>;
