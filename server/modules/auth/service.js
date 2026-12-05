import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { ROLES } from '../../../src/mock/people.js';
import { config } from '../../lib/config.js';
import { ApiError } from '../../lib/errors.js';
import { verificationMail } from '../../lib/mail-templates.js';
import { sendMail } from '../../lib/mail.js';
import { EmailToken, User } from './schema.js';

const BCRYPT_COST = 12;

/** What each mailed link opens and how long it works. */
const LINKS = {
  verify: { path: '/verify-email', hours: 24, template: verificationMail },
};

const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const fromNow = (seconds) => new Date(Date.now() + seconds * 1000);

const emailTaken = () =>
  new ApiError('Check the details below.', {
    status: 422,
    code: 'validation',
    fields: { email: 'An account already exists for this address.' },
  });

/** Let the answer go out first. Waiting for the mail would show, by its timing, that an account exists. */
function inBackground(work) {
  work.catch((error) => console.error('[mail]', error));
}

/* --------------------------------------------------------------- accounts --- */

/** The fields of an account that may leave the server. */
export function toPublic(user) {
  const { _id, name, email, role, institution, timezone, emailVerified, twoFactor, createdAt } =
    user;
  const roleLabel = ROLES[role].label;
  return {
    id: _id,
    name,
    email,
    role,
    roleLabel,
    institution,
    timezone,
    emailVerified,
    twoFactor,
    createdAt,
  };
}

/** Hash a password for storage. */
export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

async function saveUser(user) {
  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) throw emailTaken();
    throw error;
  }
}

/** Create an unverified Observer and mail the confirmation link. */
export async function register({ name, email, password, timezone }) {
  const user = new User({ name, email, timezone, passwordHash: await hashPassword(password) });
  await saveUser(user);
  inBackground(mailLink(user, 'verify'));
  return { user: toPublic(user), verificationRequired: true };
}

/* ------------------------------------------------------------ mailed links --- */

async function mailLink(user, purpose, newEmail) {
  const { path, hours, template } = LINKS[purpose];
  const token = randomBytes(32).toString('base64url');
  await EmailToken.create({
    userId: user.id,
    purpose,
    newEmail,
    tokenHash: sha256(token),
    expiresAt: fromNow(hours * 3600),
  });
  const url = `${config.clientOrigin}${path}?token=${token}`;
  await sendMail({ to: newEmail ?? user.email, ...template({ name: user.name, url, hours }) });
}

async function mailLinkIfFound(filter, purpose) {
  const user = await User.findOne(filter);
  if (user) await mailLink(user, purpose);
}

/** Use up a mailed link. Finding it and marking it used is one database step, so it works only once. */
async function spendLink(token, purpose) {
  const link = await EmailToken.findOneAndUpdate(
    { tokenHash: sha256(token), purpose, usedAt: null, expiresAt: { $gt: new Date() } },
    { usedAt: new Date() },
  );
  const user = link && (await User.findById(link.userId));
  if (!user) {
    throw new ApiError('That link is not valid any more. Ask for a new one.', {
      status: 400,
      code: 'bad_token',
    });
  }
  return { user, newEmail: link.newEmail };
}

/** Cancel the reset links that still wait in an inbox. */
async function cancelResetLinks(userId) {
  await EmailToken.updateMany({ userId, purpose: 'reset', usedAt: null }, { usedAt: new Date() });
}

/** Confirm the address the link was sent to: a new account's, or the one an account is changing to. */
export async function verifyEmail(token) {
  const { user, newEmail } = await spendLink(token, 'verify');
  if (newEmail) user.email = newEmail;
  user.emailVerified = true;
  if (user.status === 'unverified') user.status = 'active';
  await saveUser(user);
  // Whoever reads the old inbox must not be able to set a new password.
  if (newEmail) await cancelResetLinks(user.id);
}

/** Mail a new confirmation link if the address belongs to an unverified account. The caller is not told. */
export function resendVerification(email) {
  inBackground(mailLinkIfFound({ email, emailVerified: false }, 'verify'));
}
