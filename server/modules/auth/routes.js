import { Router } from 'express';
import { send } from '../../lib/envelope.js';
import { ApiError } from '../../lib/errors.js';
import { authLimiter } from '../../lib/rate-limit.js';
import { validate } from '../../lib/validate.js';
import { emailBody, loginBody, registerBody, resetBody, tokenBody } from './schema.js';
import * as service from './service.js';

const router = Router();
export default router;

// No expiry on the cookies: a session lasts as long as the browser session (SRS 4.1.7).
const COOKIE = { httpOnly: true, secure: true, sameSite: 'lax' };
const REFRESH_COOKIE = { ...COOKIE, path: '/api/auth' };

function setSession(res, { accessToken, refreshToken }) {
  res.cookie('sn_access', accessToken, COOKIE);
  if (refreshToken) res.cookie('sn_refresh', refreshToken, REFRESH_COOKIE);
}

/** Drop both session cookies. The profile module uses it when an account is deleted. */
export function clearSession(res) {
  res.clearCookie('sn_access', COOKIE);
  res.clearCookie('sn_refresh', REFRESH_COOKIE);
}

/** The refresh cookie as text. cookie-parser turns a value that starts with "j:" into an object. */
const refreshCookie = (req) => String(req.cookies.sn_refresh ?? '');

router.post('/auth/register', authLimiter, validate(registerBody), async (req, res) => {
  res.status(201);
  send(res, await service.register(req.input));
});

router.post('/auth/verify-email', authLimiter, validate(tokenBody), async (req, res) => {
  await service.verifyEmail(req.input.token);
  send(res, { verified: true });
});

router.post('/auth/resend-verification', authLimiter, validate(emailBody), (req, res) => {
  service.resendVerification(req.input.email);
  send(res, { sent: true });
});

router.post('/auth/forgot-password', authLimiter, validate(emailBody), (req, res) => {
  service.requestPasswordReset(req.input.email);
  send(res, { sent: true });
});

router.post('/auth/reset-password', authLimiter, validate(resetBody), async (req, res) => {
  await service.resetPassword(req.input);
  send(res, { reset: true });
});

router.post('/auth/login', authLimiter, validate(loginBody), async (req, res) => {
  const { user, ...tokens } = await service.login(req.input, req.get('User-Agent'));
  setSession(res, tokens);
  send(res, user);
});

router.post('/auth/refresh', authLimiter, async (req, res) => {
  const tokens = await service.refresh(refreshCookie(req));
  if (!tokens) {
    clearSession(res);
    throw new ApiError('Your session has ended. Sign in again.', {
      status: 401,
      code: 'unauthenticated',
    });
  }
  setSession(res, tokens);
  send(res, { refreshed: true });
});

router.post('/auth/logout', async (req, res) => {
  await service.logout(refreshCookie(req));
  clearSession(res);
  send(res, true);
});

/** Who is signed in, or null for a guest. */
router.get('/auth/me', async (req, res) => {
  if (!req.user && refreshCookie(req)) {
    // The access token is gone but the session may not be: a 401 makes the client refresh and ask again.
    throw new ApiError('Sign in to continue.', { status: 401, code: 'unauthenticated' });
  }
  send(res, req.user ? await service.publicUser(req.user.id) : null);
});
