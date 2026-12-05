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
  // The collection is created below, with its validator, so Mongoose must not create it first.
  { collection: 'auditlog', versionKey: false, autoCreate: false, autoIndex: false },
);

function refuse() {
  throw new Error('The audit log is append only.');
}
auditSchema.pre(
  [
    'updateOne',
    'updateMany',
    'replaceOne',
    'findOneAndUpdate',
    'findOneAndReplace',
    'deleteOne',
    'deleteMany',
    'findOneAndDelete',
  ],
  refuse,
);
auditSchema.pre('save', function onlyNew() {
  if (!this.isNew) refuse();
});

export const AuditEntry = mongoose.model('AuditEntry', auditSchema);

/** Create the collection with a validator, so MongoDB itself refuses an incomplete entry. */
export async function prepareAuditLog() {
  const text = { bsonType: 'string', minLength: 1 };
  await AuditEntry.createCollection({
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['actorId', 'action', 'targetRef', 'detail', 'at'],
        properties: {
          actorId: text,
          action: text,
          targetRef: text,
          detail: text,
          at: { bsonType: 'date' },
        },
      },
    },
  });
  await AuditEntry.createIndexes();
}

/**
 * Append one entry. Entries are never edited or removed, so pass ids in `actorId`
 * and `targetRef` and keep names and addresses out: a deleted person must be forgotten.
 */
export async function writeAudit({ actorId, action, targetRef, detail }) {
  await AuditEntry.create({ actorId, action, targetRef, detail });
}
