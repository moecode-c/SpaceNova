import { Router } from 'express';
import { send } from '../../lib/envelope.js';
import { validate } from '../../lib/validate.js';
import { emailBody, registerBody, tokenBody } from './schema.js';
import * as service from './service.js';

const router = Router();
export default router;

router.post('/auth/register', validate(registerBody), async (req, res) => {
  res.status(201);
  send(res, await service.register(req.input));
});

router.post('/auth/verify-email', validate(tokenBody), async (req, res) => {
  await service.verifyEmail(req.input.token);
  send(res, { verified: true });
});

router.post('/auth/resend-verification', validate(emailBody), (req, res) => {
  service.resendVerification(req.input.email);
  send(res, { sent: true });
});
