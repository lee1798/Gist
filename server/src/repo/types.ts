export type SyncKind = 'progress' | 'bookmark' | 'highlight' | 'flashcard' | 'settings';

export type UserRecord = { id: string; email: string; passwordHash: string; createdAt: string; reset?: ResetCode | null; passwordChangedAt?: number };
export type ResetCode = { hash: string; expiresAt: number; attempts: number };

export type SyncRow = {
  userId: string;
  id: string;
  kind: SyncKind;
  updatedAt: string; // ISO, set by the device that made the change
  deletedAt: string | null; // soft delete, so deletions sync too
  data: Record<string, unknown>;
  seq: number; // grows by one for every change this server accepts for the user
};

export type CachedTranslation = { word: string; translation: string; meaning: string; pos?: string };

export class EmailTakenError extends Error {}

/** Everything the app needs from a database. There is an in-memory version (tests) and a MongoDB version. */
export interface Repo {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(u: { email: string; passwordHash: string }): Promise<UserRecord>; // throws EmailTakenError
  /** Removes the account and everything synced to it. */
  setReset(id: string, reset: ResetCode): Promise<void>;
  /** Counts one try and returns the code as it now stands. */
  countResetTry(id: string): Promise<ResetCode | null>;
  /** Saves the new password and throws away any reset code. */
  setPassword(id: string, passwordHash: string): Promise<void>;
  deleteUser(id: string): Promise<void>;

  getSyncRow(userId: string, id: string): Promise<SyncRow | null>;
  /** Saves the row and gives it the next seq number for this user. */
  upsertSyncRow(row: Omit<SyncRow, 'seq'>): Promise<SyncRow>;
  listSyncRows(userId: string, afterSeq: number, limit: number): Promise<SyncRow[]>;

  getTranslation(word: string): Promise<CachedTranslation | null>;
  saveTranslation(t: CachedTranslation): Promise<void>;
}
