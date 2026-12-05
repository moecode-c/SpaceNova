import { beforeEach, describe, expect, test } from 'vitest';
import { sendMail } from '../../lib/mail.js';
import { api, mailedToken } from '../../test/helpers.js';
import { EmailToken, User } from './schema.js';

const LAYLA = 'layla.haddad@example.org';
const UNVERIFIED = 'mei.tanaka@example.org';
const password = process.env.SEED_PASSWORD;

const newAccount = (email) => ({
  name: 'New Person',
  email,
  password: 'first-password-1',
  confirmPassword: 'first-password-1',
  timezone: 'Africa/Cairo',
  acceptedTerms: true,
});
const register = (body) => api.post('/api/auth/register').send(body);
const login = (email, secret = password) =>
  api.post('/api/auth/login').send({ email, password: secret });
const verify = (token) => api.post('/api/auth/verify-email').send({ token });

beforeEach(() => sendMail.mockClear());

describe('registration', () => {
  test('creates an Observer who can sign in only after opening the mailed link', async () => {
    const email = 'new.person@example.org';
    const { body } = await register(newAccount(email)).expect(201);
    expect(body.data.verificationRequired).toBe(true);
    expect(body.data.user).toMatchObject({
      email,
      role: 'user',
      timezone: 'Africa/Cairo',
      emailVerified: false,
    });
    expect(JSON.stringify(body)).not.toMatch(/hash/i);

    const refused = await login(email, 'first-password-1').expect(403);
    expect(refused.body.error.code).toBe('unverified');

    await verify(await mailedToken(email)).expect(200);
    await login(email, 'first-password-1').expect(200);
  });

  test('falls back to UTC when the browser reports a timezone nobody knows', async () => {
    const body = { ...newAccount('etc@example.org'), timezone: 'Etc/Unknown' };
    expect((await register(body).expect(201)).body.data.user.timezone).toBe('UTC');
  });

  test('stores the password as a bcrypt hash with cost 12', async () => {
    await register(newAccount('hashed@example.org')).expect(201);
    const { passwordHash } = await User.findOne({ email: 'hashed@example.org' });
    expect(passwordHash).toMatch(/^\$2b\$12\$/);
  });

  test('does not take a role from the request', async () => {
    const { body } = await register({ ...newAccount('boss@example.org'), role: 'admin' }).expect(
      400,
    );
    expect(body.error.message).toContain('role');
    expect(await User.exists({ email: 'boss@example.org' })).toBeNull();
  });

  test('refuses an address that already has an account, whatever its capitals', async () => {
    const { body } = await register(newAccount('Layla.Haddad@Example.org')).expect(422);
    expect(body.error.fields).toEqual({ email: 'An account already exists for this address.' });
  });

  test('creates one account when the form is sent twice at the same moment', async () => {
    const body = newAccount('double.click@example.org');
    const answers = await Promise.all([register(body), register(body)]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 422]);
  });

  test('answers with one message for each field that breaks a rule', async () => {
    const { body } = await register({
      name: ' ',
      email: 'not an address',
      password: 'onlyletters',
      confirmPassword: 'different',
      acceptedTerms: false,
    }).expect(422);
    expect(body.error).toEqual({
      status: 422,
      code: 'validation',
      message: 'Check the details below.',
      fields: {
        name: 'Enter your full name.',
        email: 'Enter a valid email address.',
        password: 'Mix letters and numbers.',
        confirmPassword: 'The two passwords do not match.',
        acceptedTerms: 'Accept the terms to continue.',
      },
    });
  });
});

describe('the confirmation link', () => {
  test('works once', async () => {
    const email = 'once@example.org';
    await register(newAccount(email)).expect(201);
    const token = await mailedToken(email);
    await verify(token).expect(200);
    const { body } = await verify(token).expect(400);
    expect(body.error.code).toBe('bad_token');
  });

  test('stops working after a day', async () => {
    const email = 'late@example.org';
    await register(newAccount(email)).expect(201);
    const token = await mailedToken(email);
    const { _id: userId } = await User.findOne({ email });
    const { expiresAt } = await EmailToken.findOne({ userId });
    expect((expiresAt - Date.now()) / 3_600_000).toBeCloseTo(24, 1);

    await EmailToken.updateOne({ userId }, { expiresAt: new Date(Date.now() - 1000) });
    await verify(token).expect(400);
  });

  test('is sent again on request, and the answer does not show who has an account', async () => {
    const resend = (email) => api.post('/api/auth/resend-verification').send({ email }).expect(200);
    const answers = [
      await resend(UNVERIFIED),
      await resend(LAYLA),
      await resend('nobody@example.org'),
    ];
    expect(answers.map(({ body }) => body.data)).toEqual(Array(3).fill({ sent: true }));

    await mailedToken(UNVERIFIED);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });
});
