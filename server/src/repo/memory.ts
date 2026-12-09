import { randomUUID } from 'node:crypto';
import { CachedTranslation, EmailTakenError, Repo, SyncRow, UserRecord, ResetCode } from './types';

/** In-memory database used by the tests (and handy for trying the API without MongoDB). */
export class MemoryRepo implements Repo {
  private users = new Map<string, UserRecord>();
  private rows = new Map<string, SyncRow>();
  private counters = new Map<string, number>();
  private translations = new Map<string, CachedTranslation>();

  async findUserByEmail(email: string) {
    return [...this.users.values()].find((u) => u.email === email) ?? null;
  }
  async findUserById(id: string) {
    return this.users.get(id) ?? null;
  }
  async createUser(u: { email: string; passwordHash: string }) {
    if (await this.findUserByEmail(u.email)) throw new EmailTakenError();
    const user: UserRecord = { id: randomUUID(), email: u.email, passwordHash: u.passwordHash, createdAt: new Date().toISOString() };
    this.users.set(user.id, user);
    return user;
  }

  async setReset(id: string, reset: ResetCode) {
    const u = this.users.get(id);
    if (u) this.users.set(id, { ...u, reset });
  }
  async countResetTry(id: string) {
    const r = this.users.get(id)?.reset;
    if (!r) return null;
    const next = { ...r, attempts: r.attempts + 1 };
    await this.setReset(id, next);
    return next;
  }
  async setPassword(id: string, passwordHash: string) {
    const u = this.users.get(id);
    if (u) this.users.set(id, { ...u, passwordHash, reset: null, passwordChangedAt: Date.now() });
  }
  async deleteUser(id: string) {
    this.users.delete(id);
    this.counters.delete(id);
    this.rows.forEach((r, k) => {
      if (r.userId === id) this.rows.delete(k);
    });
  }

  async getSyncRow(userId: string, id: string) {
    return this.rows.get(`${userId}|${id}`) ?? null;
  }
  async upsertSyncRow(row: Omit<SyncRow, 'seq'>) {
    const seq = (this.counters.get(row.userId) ?? 0) + 1;
    this.counters.set(row.userId, seq);
    const saved: SyncRow = { ...row, seq };
    this.rows.set(`${row.userId}|${row.id}`, saved);
    return saved;
  }
  async listSyncRows(userId: string, afterSeq: number, limit: number) {
    return [...this.rows.values()]
      .filter((r) => r.userId === userId && r.seq > afterSeq)
      .sort((a, b) => a.seq - b.seq)
      .slice(0, limit);
  }

  async getTranslation(word: string) {
    return this.translations.get(word) ?? null;
  }
  async saveTranslation(t: CachedTranslation) {
    this.translations.set(t.word, t);
  }
}
