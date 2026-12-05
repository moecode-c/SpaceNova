import { rateLimit } from 'express-rate-limit';
import { ApiError } from './errors.js';

/**
 * At most 10 attempts a minute from one address, counted together across every
 * route that checks a password, a mailed link or a refresh token (SRS 6.2.6).
 */
// shortcut: the counts live in this process, share them in a store when the API runs as more than one instance.
export const authLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(
      new ApiError('Too many attempts. Wait a minute and try again.', {
        status: 429,
        code: 'rate_limited',
      }),
    ),
});
