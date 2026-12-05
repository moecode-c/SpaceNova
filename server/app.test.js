import { spawnSync } from 'node:child_process';
import request from 'supertest';
import { afterEach, describe, expect, test } from 'vitest';
import { createApp } from './app.js';
import { config } from './lib/config.js';
import { api } from './test/helpers.js';

describe('every answer', () => {
  test('carries the Helmet headers, and is never stored by a cache', async () => {
    const { headers } = await api.get('/api/auth/me').expect(200);
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
    expect(headers['cache-control']).toBe('no-store');
  });

  test('lets only the front end read it from another origin', async () => {
    const { headers } = await api
      .get('/api/auth/me')
      .set('Origin', 'https://elsewhere.example')
      .expect(200);
    expect(headers['access-control-allow-origin']).toBe(config.clientOrigin);
    expect(headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('a request the server cannot use', () => {
  const error = (status, code) =>
    expect.objectContaining({ status, code, message: expect.any(String) });

  test('gets a 400 when it is malformed', async () => {
    const send = (body, type = 'application/json') =>
      api.post('/api/auth/login').set('Content-Type', type).send(body).expect(400);
    const answers = [
      await send('{"email":'),
      await send({ email: { $gt: '' }, password: 'x' }),
      await send({ password: 'x' }),
      await send({ email: 'a@example.org', password: 'x', extra: 1 }),
      await send('email=a@example.org', 'application/x-www-form-urlencoded'),
      await send(undefined),
    ];
    for (const { body } of answers) expect(body.error).toEqual(error(400, 'bad_request'));
  });

  test('gets a 404 for an unknown path, and a 413 for a guest body over 100 kB', async () => {
    expect((await api.get('/api/nothing-here').expect(404)).body.error).toEqual(
      error(404, 'not_found'),
    );
    const large = { name: 'x'.repeat(200_000) };
    await api.post('/api/auth/register').send(large).expect(413);
    // A signed-in Researcher uploads datasets, so the same size passes and only the content is refused.
    await api.patch('/api/me').set('X-Dev-User', 'layla-haddad').send(large).expect(422);
  });
});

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

describe('in production', () => {
  afterEach(() => Object.assign(config, { production: false, devAuth: true }));

  test('HTTP is redirected to HTTPS and the development header does nothing', async () => {
    Object.assign(config, { production: true, devAuth: false });
    const app = await createApp();
    const plain = await request(app)
      .get('/api/settings?a=1')
      .set('Host', 'api.example.org')
      .expect(308);
    expect(plain.headers.location).toBe('https://api.example.org/api/settings?a=1');

    const secure = (path) => request(app).get(path).set('X-Forwarded-Proto', 'https');
    await secure('/api/settings').expect(200);
    await secure('/api/admin/users').set('X-Dev-User', 'omar-farouk').expect(401);
  });

  test('the server refuses to start with a missing or unsafe setting', () => {
    const good = {
      NODE_ENV: 'production',
      MONGO_URL: 'mongodb://db.example.org/spacenova',
      JWT_SECRET: 'x'.repeat(32),
      CLIENT_ORIGIN: 'https://spacenova.example',
      SMTP_URL: 'smtps://mail.example.org',
    };
    const start = (env) =>
      spawnSync(process.execPath, ['server/lib/config.js'], {
        env: { ...good, ...env },
        encoding: 'utf8',
      });

    expect(start({}).status).toBe(0);
    for (const [env, message] of [
      [{ DEV_AUTH: 'true' }, 'DEV_AUTH'],
      [{ JWT_SECRET: 'short' }, 'JWT_SECRET'],
      [{ MONGO_URL: '' }, 'MONGO_URL'],
      [{ SMTP_URL: '' }, 'SMTP_URL'],
    ]) {
      const { status, stderr } = start(env);
      expect(status).toBe(1);
      expect(stderr).toContain(message);
    }
  });
});
