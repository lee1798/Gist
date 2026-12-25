export const FILE_TYPES = ['epub', 'fb2', 'fb3', 'pdf', 'mobi', 'zip', 'doc', 'docx', 'txt', 'htm', 'html', 'xml', 'cbr', 'cbz', 'rar', 'azw', 'azw3', 'prc', 'odt', 'rtf', 'otf', 'ttf'] as const;
export type FileType = (typeof FILE_TYPES)[number];

/** Ticked by default in the filter list. HTML is deliberately left off. */
export const DEFAULT_FILTERS: readonly FileType[] = ['epub', 'fb2', 'fb3', 'pdf', 'mobi', 'zip', 'doc', 'docx', 'txt'];

export const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
};
