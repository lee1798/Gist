import mongoose, { Schema } from 'mongoose';
import { CachedTranslation, EmailTakenError, Repo, SyncRow, UserRecord, ResetCode } from './types';

// NOTE: this adapter type-checks, but it has not been run against a real MongoDB yet
// (the build sandbox could not download a MongoDB server). Run the app against Atlas or a local
// MongoDB and test register, login, sync and translate before relying on it.

const User = mongoose.model(
  'User',
  new Schema({ email: { type: String, required: true, unique: true }, passwordHash: { type: String, required: true }, createdAt: { type: String, required: true }, reset: { type: Schema.Types.Mixed, default: null }, passwordChangedAt: { type: Number } }),
);

const SyncRowModel = mongoose.model(
  'SyncRow',
  (() => {
    const s = new Schema({
      userId: { type: String, required: true },
      id: { type: String, required: true },
      kind: { type: String, required: true },
      updatedAt: { type: String, required: true },
      deletedAt: { type: String, default: null },
      data: { type: Schema.Types.Mixed, default: {} },
      seq: { type: Number, required: true },
    });
    s.index({ userId: 1, id: 1 }, { unique: true });
    s.index({ userId: 1, seq: 1 });
    return s;
  })(),
);

// One counter per user, so every accepted change gets the next number (used for pulling changes).
const Counter = mongoose.model('Counter', new Schema({ _id: { type: String, required: true }, seq: { type: Number, default: 0 } }, { versionKey: false }));

const TranslationModel = mongoose.model(
  'Translation',
  new Schema({ word: { type: String, required: true, unique: true }, translation: String, meaning: String, pos: String }),
);

const toUser = (d: any): UserRecord => ({ id: String(d._id), email: d.email, passwordHash: d.passwordHash, createdAt: d.createdAt, reset: d.reset ?? null, passwordChangedAt: d.passwordChangedAt ?? undefined });
const toRow = (d: any): SyncRow => ({ userId: d.userId, id: d.id, kind: d.kind, updatedAt: d.updatedAt, deletedAt: d.deletedAt ?? null, data: d.data ?? {}, seq: d.seq });

export class MongoRepo implements Repo {
  async findUserByEmail(email: string) {
    const d = await User.findOne({ email }).lean();
    return d ? toUser(d) : null;
  }
  async findUserById(id: string) {
    if (!mongoose.isValidObjectId(id)) return null;
    const d = await User.findById(id).lean();
    return d ? toUser(d) : null;
  }
  async createUser(u: { email: string; passwordHash: string }) {
    try {
      const d = await User.create({ ...u, createdAt: new Date().toISOString() });
      return toUser(d.toObject());
    } catch (e: any) {
      if (e && e.code === 11000) throw new EmailTakenError();
      throw e;
    }
  }

  async setReset(id: string, reset: ResetCode) {
    await User.updateOne({ _id: id }, { $set: { reset } });
  }
  async countResetTry(id: string) {
    const d: any = await User.findOneAndUpdate({ _id: id, reset: { $ne: null } }, { $inc: { 'reset.attempts': 1 } }, { new: true }).lean();
    return (d?.reset as ResetCode) ?? null;
  }
  async setPassword(id: string, passwordHash: string) {
    await User.updateOne({ _id: id }, { $set: { passwordHash, reset: null, passwordChangedAt: Date.now() } });
  }
  async deleteUser(id: string) {
    // The user goes last, so a failure part-way can be retried.
    await SyncRowModel.deleteMany({ userId: id });
    await Counter.deleteOne({ _id: id });
    await User.findByIdAndDelete(id);
  }

  async getSyncRow(userId: string, id: string) {
    const d = await SyncRowModel.findOne({ userId, id }).lean();
    return d ? toRow(d) : null;
  }
  async upsertSyncRow(row: Omit<SyncRow, 'seq'>) {
    const counter = await Counter.findOneAndUpdate({ _id: row.userId }, { $inc: { seq: 1 } }, { upsert: true, new: true }).lean();
    const seq = counter!.seq as number;
    const d = await SyncRowModel.findOneAndUpdate({ userId: row.userId, id: row.id }, { ...row, seq }, { upsert: true, new: true }).lean();
    return toRow(d);
  }
  async listSyncRows(userId: string, afterSeq: number, limit: number) {
    const docs = await SyncRowModel.find({ userId, seq: { $gt: afterSeq } }).sort({ seq: 1 }).limit(limit).lean();
    return docs.map(toRow);
  }

  async getTranslation(word: string) {
    const d = await TranslationModel.findOne({ word }).lean();
    return d ? { word: d.word, translation: d.translation ?? '', meaning: d.meaning ?? '', pos: d.pos ?? undefined } : null;
  }
  async saveTranslation(t: CachedTranslation) {
    await TranslationModel.updateOne({ word: t.word }, { $set: t }, { upsert: true });
  }
}
