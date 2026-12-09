import { Book } from '../data/sampleBooks';

/** A book that came from another phone through sync: its details are here, its file is not. */
export const isMissingFile = (b: Book): boolean => !b.filePath && !!b.fileHash;
