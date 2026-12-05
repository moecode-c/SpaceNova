import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { queryString, request } from './request.js';

const answer = (status, body) => new Response(JSON.stringify(body), { status });
const ok = (data) => answer(200, { data, meta: {} });
const refused = (code = 'unauthenticated', status = 401) =>
  answer(status, { error: { status, code, message: 'Refused.', fields: null } });

/** A server that answers each path from a list, in order. */
function serve(answers) {
  const calls = [];
  vi.stubGlobal('fetch', async (url, { method }) => {
    calls.push(`${method} ${url}`);
    const next = answers[url].shift();
    if (next instanceof Error) throw next;
    return next;
  });
  return calls;
}

const signedOut = vi.fn();
beforeEach(() => {
  signedOut.mockClear();
  vi.stubGlobal('window', new EventTarget());
  window.addEventListener('spacenova:signed-out', signedOut);
});
afterEach(() => vi.unstubAllGlobals());

test('a 401 refreshes the session once and repeats the call', async () => {
  const calls = serve({ '/api/me': [refused(), ok('me')], '/api/auth/refresh': [ok(true)] });
  expect((await request('GET', '/me')).data).toBe('me');
  expect(calls).toEqual(['GET /api/me', 'POST /api/auth/refresh', 'GET /api/me']);
});

test('calls that fail together share one refresh', async () => {
  const calls = serve({
    '/api/a': [refused(), ok('a')],
    '/api/b': [refused(), ok('b')],
    '/api/auth/refresh': [ok(true)],
  });
  const answers = await Promise.all([request('GET', '/a'), request('GET', '/b')]);
  expect(answers.map(({ data }) => data)).toEqual(['a', 'b']);
  expect(calls.filter((call) => call === 'POST /api/auth/refresh')).toHaveLength(1);
});

test('a session that cannot be refreshed signs the person out', async () => {
  serve({ '/api/me': [refused()], '/api/auth/refresh': [refused()] });
  await expect(request('GET', '/me')).rejects.toMatchObject({ status: 401 });
  expect(signedOut).toHaveBeenCalledTimes(1);
});

test('a refresh that fails for another reason does not', async () => {
  for (const failure of [refused('rate_limited', 429), new TypeError('offline')]) {
    serve({ '/api/me': [refused()], '/api/auth/refresh': [failure] });
    await expect(request('GET', '/me')).rejects.toThrow();
  }
  expect(signedOut).not.toHaveBeenCalled();
});

test('a wrong password is not a session problem, and the fields reach the form', async () => {
  const calls = serve({ '/api/auth/login': [refused('invalid_credentials')] });
  await expect(request('POST', '/auth/login', {})).rejects.toMatchObject({
    code: 'invalid_credentials',
  });
  expect(calls).toHaveLength(1);

  const fields = { email: 'Enter a valid email address.' };
  serve({
    '/api/me': [
      answer(422, { error: { status: 422, code: 'validation', message: 'Check.', fields } }),
    ],
  });
  await expect(request('PATCH', '/me', {})).rejects.toMatchObject({ code: 'validation', fields });
});

test('no connection, and an answer that is not from the API, give a readable message', async () => {
  serve({ '/api/me': [new TypeError('Failed to fetch')] });
  await expect(request('GET', '/me')).rejects.toThrow(/cannot be reached/);
  serve({ '/api/me': [new Response('', { status: 500 })] });
  await expect(request('GET', '/me')).rejects.toThrow(/not answering/);
});

test('queryString repeats lists and drops empty values', () => {
  expect(queryString({ q: '', role: ['user', 'admin'], status: [], page: 1 })).toBe(
    '?role=user&role=admin&page=1',
  );
});
