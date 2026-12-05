import { ApiError } from '../../lib/errors.js';
import { emitUserDeleted } from '../../lib/events.js';
import { User } from '../auth/schema.js';
import {
  passwordMatches,
  removeAccount,
  requestEmailChange,
  setPassword,
  toPublic,
} from '../auth/service.js';

async function confirmPassword(user, password) {
  if (await passwordMatches(user, password ?? '')) return;
  throw new ApiError('Check the details below.', {
    status: 422,
    code: 'validation',
    fields: { currentPassword: 'That is not your current password.' },
  });
}

/** Save the details. A new address needs the password, and takes over only once its link is opened. */
export async function updateProfile(userId, { email, currentPassword, ...details }) {
  const user = await User.findById(userId);
  if (email && email !== user.email) {
    await confirmPassword(user, currentPassword);
    await requestEmailChange(user, email);
  }
  user.set(details);
  await user.save();
  return toPublic(user);
}

/** Change the password and sign out the account's other sessions. */
export async function changePassword(userId, { currentPassword, password }, sessionId) {
  await confirmPassword(await User.findById(userId), currentPassword);
  await setPassword(userId, password, sessionId);
}

/**
 * Delete the account. The other modules go first: if one of them fails the account
 * is still there, so the person can try again instead of leaving records behind.
 */
export async function deleteAccount({ id, role }) {
  if (role === 'admin' && (await User.countDocuments({ role, status: 'active' })) === 1) {
    throw new ApiError('You are the only administrator. Give another account that role first.', {
      status: 409,
      code: 'last_admin',
    });
  }
  await emitUserDeleted(id);
  await removeAccount(id);
}
