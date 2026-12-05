import { describe, expect, test } from 'vitest';
import { api } from './test/helpers.js';

describe('a protected route', () => {
  test('answers 401 without a session and 403 when the role does not cover it', async () => {
    expect((await api.get('/api/admin/users').expect(401)).body.error.code).toBe('unauthenticated');
    for (const id of ['layla-haddad', 'mohammed-essam', 'nadia-petrova']) {
      const { body } = await api.get('/api/admin/users').set('X-Dev-User', id).expect(403);
      expect(body.error.code).toBe('forbidden');
    }
    await api.get('/api/admin/users').set('X-Dev-User', 'omar-farouk').expect(200);
  });

  test('does not accept a suspended or unknown development user', async () => {
    for (const id of ['ingrid-moen', 'mei-tanaka', 'nobody']) {
      await api.delete('/api/me').set('X-Dev-User', id).expect(401);
    }
  });
});
