import { Router } from 'express';
import { requireCapability } from '../../lib/auth-context.js';
import { send } from '../../lib/envelope.js';
import { authLimiter } from '../../lib/rate-limit.js';
import { validate } from '../../lib/validate.js';
import { clearSession } from '../auth/routes.js';
import { changePasswordBody, profileBody } from './schema.js';
import * as service from './service.js';

const router = Router();
export default router;

// Both routes that check a password are limited like sign-in is.
router.patch(
  '/me',
  requireCapability('observe'),
  authLimiter,
  validate(profileBody),
  async (req, res) => {
    send(res, await service.updateProfile(req.user.id, req.input));
  },
);

router.post(
  '/me/password',
  requireCapability('observe'),
  authLimiter,
  validate(changePasswordBody),
  async (req, res) => {
    await service.changePassword(req.user.id, req.input, req.sessionId);
    send(res, { changed: true });
  },
);

router.delete('/me', requireCapability('observe'), async (req, res) => {
  await service.deleteAccount(req.user);
  clearSession(res);
  send(res, { deleted: true });
});
