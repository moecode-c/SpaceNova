import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';

const auditSchema = new mongoose.Schema(
  {
    _id: { type: String, default: randomUUID },
    actorId: { type: String, required: true },
    action: { type: String, required: true, index: true },
    targetRef: { type: String, required: true },
    detail: { type: String, required: true },
    at: { type: Date, default: Date.now, index: -1 },
  },
  { collection: 'auditlog', versionKey: false },
);

export const AuditEntry = mongoose.model('AuditEntry', auditSchema);

/**
 * Append one entry. Entries are never edited or removed, so pass ids in `actorId`
 * and `targetRef` and keep names and addresses out: a deleted person must be forgotten.
 */
export async function writeAudit({ actorId, action, targetRef, detail }) {
  await AuditEntry.create({ actorId, action, targetRef, detail });
}
