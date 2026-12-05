import { describe, expect, test } from 'vitest';
import { DEFAULTS } from '../../../src/engine/defaults.js';
import { AuditEntry } from '../../lib/audit.js';
import { getSettings, Setting } from '../../lib/settings.js';
import { api } from '../../test/helpers.js';

const ADMIN = 'omar-farouk';
const patch = (body) => api.patch('/api/admin/settings').set('X-Dev-User', ADMIN).send(body);

test('anybody reads the settings, and only an Admin changes them', async () => {
  expect((await api.get('/api/settings').expect(200)).body.data).toEqual(DEFAULTS);
  await api.get('/api/admin/settings').expect(401);
  await api.get('/api/admin/settings').set('X-Dev-User', 'layla-haddad').expect(403);
  await api.patch('/api/admin/settings').set('X-Dev-User', 'nadia-petrova').send({}).expect(403);
  expect(
    (await api.get('/api/admin/settings').set('X-Dev-User', ADMIN).expect(200)).body.data,
  ).toEqual(DEFAULTS);
});

test('a change shows in the answer, in getSettings() and in the audit log', async () => {
  const change = { minElevationDeg: 15, cacheTtlMinutes: { launches: 90 } };
  const expected = {
    ...DEFAULTS,
    minElevationDeg: 15,
    cacheTtlMinutes: { ...DEFAULTS.cacheTtlMinutes, launches: 90 },
  };
  expect((await patch(change).expect(200)).body.data).toEqual(expected);
  expect(await getSettings()).toEqual(expected);

  const entry = await AuditEntry.findOne({ action: 'threshold.update', actorId: ADMIN }).sort({
    at: -1,
  });
  expect(entry.detail).toContain('minElevationDeg: 10 to 15');
  expect(entry.detail).toContain('cacheTtlMinutes.launches: 60 to 90');
  expect((await Setting.find()).map(({ key }) => key).sort()).toEqual([
    'cacheTtlMinutes',
    'minElevationDeg',
  ]);
});

test('saving the same values again writes no audit entry', async () => {
  const before = await AuditEntry.countDocuments();
  await patch(await getSettings()).expect(200);
  expect(await AuditEntry.countDocuments()).toBe(before);
});

describe('a value', () => {
  test('outside its range gets a message on its own field, and nothing is stored', async () => {
    const before = await getSettings();
    const { body } = await patch({ turnaroundMinutes: 3, freshness: { freshHours: 0 } }).expect(
      422,
    );
    expect(body.error.fields).toEqual({ 'freshness.freshHours': 'Use 1 to 720.' });
    expect(await getSettings()).toEqual(before);
  });

  test('has to fit the others in its group', async () => {
    const bands = await patch({ freshness: { freshHours: 100, usableHours: 50 } }).expect(422);
    expect(bands.body.error.fields.freshness).toMatch(/usable band/);
    const none = { elevation: 0, duration: 0, illumination: 0, sky: 0, freshness: 0 };
    expect(
      (await patch({ scoreWeights: none }).expect(422)).body.error.fields.scoreWeights,
    ).toMatch(/above zero/);
  });

  test('of the wrong type, or under an unknown name, is a malformed request', async () => {
    for (const body of [
      { minElevationDeg: '15' },
      { freshness: null },
      { freshness: 5 },
      { applyHorizonMask: 'yes' },
      { somethingElse: 1 },
      { freshness: { other: 1 } },
      [1, 2],
    ]) {
      await patch(body).expect(400);
    }
  });
});
