import { Router } from 'express';
import { requireCapability } from '../../lib/auth-context.js';
import { send } from '../../lib/envelope.js';
import { validate } from '../../lib/validate.js';
import { userPatch, usersQuery } from './schema.js';
import * as service from './service.js';

const router = Router();
export default router;

const META = { source: 'users', sourceLabel: 'Account register' };

router.get(
  '/admin/users',
  requireCapability('admin'),
  validate(usersQuery, 'query'),
  async (req, res) => {
    send(res, await service.listUsers(req.input), META);
  },
);

router.patch(
  '/admin/users/:id',
  requireCapability('admin'),
  validate(userPatch),
  async (req, res) => {
    send(res, await service.updateUser(req.user.id, req.params.id, req.input), META);
  },
);
