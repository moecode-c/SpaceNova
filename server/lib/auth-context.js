import { CAPABILITIES } from '../../src/lib/capabilities.js';
import { findActiveUser, readAccessToken } from '../modules/auth/service.js';
import { config } from './config.js';
import { ApiError } from './errors.js';

/** Put the signed-in account on req.user = { id, role, name, email }. It stays undefined for a guest. */
export async function authContext(req, res, next) {
  const devUser = config.devAuth && req.get('X-Dev-User');
  const signedIn = devUser
    ? { user: await findActiveUser(devUser) }
    : await readAccessToken(req.cookies.sn_access);

  if (signedIn?.user) {
    const { id, role, name, email } = signedIn.user;
    req.user = { id, role, name, email };
    req.sessionId = signedIn.sessionId;
  }
  next();
}

/** Middleware: let the request through only when the account's role has the capability. */
export function requireCapability(capability) {
  return (req, res, next) => {
    if (CAPABILITIES[req.user?.role ?? 'guest'].includes(capability)) return next();
    if (!req.user)
      throw new ApiError('Sign in to continue.', { status: 401, code: 'unauthenticated' });
    throw new ApiError('Your role does not cover this area.', { status: 403, code: 'forbidden' });
  };
}
