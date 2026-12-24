import { integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Typed description of every table, for Drizzle queries. The tables themselves are still created by the
 * versioned migrations in schema.ts. tables.test.ts compares this file with the real database, so the two cannot drift apart.
 */

export const books = sqliteTable('books', {
  id: text('id').primaryKey().notNull(),
  title: text('title').notNull(),
  author: text('author').notNull(),
  progress: real('progress').notNull().default(0),
  coverColor: text('cover_color').notNull(),
  lastReadAt: text('last_read_at'),
  filePath: text('file_path'),
  coverUri: text('cover_uri'),
  fileHash: text('file_hash'),
  lastCfi: text('last_cfi'),
});

export const cards = sqliteTable('cards', {
  id: text('id').primaryKey().notNull(),
  word: text('word').notNull(),
  translation: text('translation').notNull(),
  meaning: text('meaning').notNull(),
  sentence: text('sentence'),
  book: text('book'),
  easeFactor: real('ease_factor').notNull(),
  intervalDays: integer('interval_days').notNull(),
  repetitions: integer('repetitions').notNull(),
  dueDate: text('due_date').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const reviewDates = sqliteTable('review_dates', { day: text('day').primaryKey().notNull() });

export const bookmarks = sqliteTable('bookmarks', {
  id: text('id').primaryKey().notNull(),
  bookId: text('book_id').notNull(),
  locationKey: text('location_key').notNull(),
  label: text('label').notNull(),
  excerpt: text('excerpt').notNull(),
  createdAt: text('created_at').notNull(),
});

export const highlights = sqliteTable('highlights', {
  id: text('id').primaryKey().notNull(),
  bookId: text('book_id').notNull(),
  locationKey: text('location_key').notNull(),
  text: text('text').notNull(),
  color: text('color').notNull(),
  note: text('note'),
  label: text('label').notNull(),
  createdAt: text('created_at').notNull(),
});

export const settings = sqliteTable('settings', { key: text('key').primaryKey().notNull(), value: text('value').notNull() });

export const readingDays = sqliteTable('reading_days', {
  day: text('day').primaryKey().notNull(),
  seconds: integer('seconds').notNull().default(0),
  pages: integer('pages').notNull().default(0),
});

export const shelves = sqliteTable('shelves', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  position: integer('position').notNull().default(0),
});

export const shelfBooks = sqliteTable(
  'shelf_books',
  {
    shelfId: text('shelf_id').notNull(),
    bookId: text('book_id').notNull(),
    position: integer('position').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.shelfId, t.bookId] })],
);

export const allTables = { books, cards, reviewDates, bookmarks, highlights, settings, readingDays, shelves, shelfBooks };
