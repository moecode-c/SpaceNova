import { expect, test } from 'vitest';
import { AuditEntry, writeAudit } from '../../lib/audit.js';
import { api } from '../../test/helpers.js';

const list = (query = {}) =>
  api.get('/api/admin/audit').query(query).set('X-Dev-User', 'omar-farouk');

test('only an Admin reads the log', async () => {
  await api.get('/api/admin/audit').expect(401);
  await api.get('/api/admin/audit').set('X-Dev-User', 'mohammed-essam').expect(403);
});

test('the newest entry comes first, with names looked up from the stored ids', async () => {
  await writeAudit({
    actorId: 'elena-vasquez',
    action: 'user.role',
    targetRef: 'layla-haddad',
    detail: 'Role changed from user to engineer.',
  });
  const { body } = await list({ pageSize: 5 }).expect(200);
  expect(body.data).toMatchObject({ page: 1, pages: 9, total: 45 });
  expect(body.data.rows[0]).toMatchObject({
    actorName: 'Elena Vasquez',
    label: 'Changed an account role',
    target: 'layla.haddad@example.org',
    detail: 'Role changed from user to engineer.',
  });
  const times = body.data.rows.map(({ at }) => at);
  expect(times).toEqual([...times].sort().reverse());
  expect(body.meta.actions).toContain('threshold.update');
});

test('search covers names, addresses and labels, and the action filter takes several', async () => {
  const rows = async (query) =>
    (await list({ ...query, pageSize: 100 }).expect(200)).body.data.rows;
  const byName = await rows({ q: 'elena' });
  expect(byName.length).toBeGreaterThan(0);
  expect(
    byName.every(({ actorId, target }) => actorId === 'elena-vasquez' || /elena/i.test(target)),
  ).toBe(true);

  const byLabel = await rows({ q: 'changed an account ROLE' });
  expect(byLabel.length).toBeGreaterThan(0);
  expect(new Set(byLabel.map(({ action }) => action))).toEqual(new Set(['user.role']));

  const filtered = await rows({ action: ['user.role', 'user.suspend'] });
  expect(new Set(filtered.map(({ action }) => action))).toEqual(
    new Set(['user.role', 'user.suspend']),
  );
  expect(await rows({ q: 'no entry says this' })).toEqual([]);
});

test('an entry stays when its people are gone', async () => {
  await writeAudit({
    actorId: 'gone-1',
    action: 'user.role',
    targetRef: 'gone-2',
    detail: 'Kept after deletion.',
  });
  const { body } = await list({ q: 'Kept after deletion' }).expect(200);
  expect(body.data.rows[0]).toMatchObject({ actorName: 'Deleted account', target: 'gone-2' });
});

test('an entry cannot be changed or removed', async () => {
  const entry = await AuditEntry.findOne();
  const tries = [
    () => AuditEntry.updateOne({ _id: entry.id }, { detail: 'x' }),
    () => AuditEntry.updateMany({}, { detail: 'x' }),
    () => AuditEntry.findByIdAndUpdate(entry.id, { detail: 'x' }),
    () => AuditEntry.replaceOne({ _id: entry.id }, { detail: 'x' }),
    () => AuditEntry.deleteOne({ _id: entry.id }),
    () => AuditEntry.deleteMany({}),
    () => AuditEntry.findByIdAndDelete(entry.id),
    () => entry.deleteOne(),
    () => entry.set({ detail: 'x' }).save(),
  ];
  for (const attempt of tries) await expect(attempt()).rejects.toThrow('append only');
  for (const method of ['patch', 'delete', 'post']) {
    await api[method](`/api/admin/audit/${entry.id}`).set('X-Dev-User', 'omar-farouk').expect(404);
  }
});

test('MongoDB itself refuses an incomplete entry', async () => {
  const complete = {
    _id: 'raw-1',
    actorId: 'a',
    action: 'b',
    targetRef: 'c',
    detail: 'd',
    at: new Date(),
  };
  await AuditEntry.collection.insertOne(complete);
  const { detail, ...withoutDetail } = complete;
  for (const entry of [withoutDetail, { ...complete, actorId: '' }, { ...complete, at: 'today' }]) {
    await expect(AuditEntry.collection.insertOne({ ...entry, _id: 'raw-2' })).rejects.toThrow(
      'Document failed validation',
    );
  }
});
