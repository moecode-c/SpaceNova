import { readAccessToken } from '../modules/auth/service.js';

/** Put the signed-in account on req.user = { id, role, name, email }. It stays undefined for a guest. */
export async function authContext(req, res, next) {
  const signedIn = await readAccessToken(req.cookies.sn_access);

  if (signedIn?.user) {
    const { id, role, name, email } = signedIn.user;
    req.user = { id, role, name, email };
    req.sessionId = signedIn.sessionId;
  }
  next();
}
