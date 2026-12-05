import Joi from 'joi';
import { paging } from '../../lib/query.js';
import { ROLE_NAMES, STATUS_NAMES } from '../auth/schema.js';

const oneOrMore = (names) =>
  Joi.array()
    .items(Joi.valid(...names))
    .single()
    .default([]);

export const usersQuery = Joi.object({
  q: Joi.string().trim().max(100).allow(''),
  role: oneOrMore(ROLE_NAMES),
  status: oneOrMore(STATUS_NAMES),
  sort: Joi.valid(
    'name',
    'email',
    'institution',
    'role',
    'status',
    'lastSeenAt',
    'createdAt',
  ).default('name'),
  direction: Joi.valid('asc', 'desc').default('asc'),
  ...paging(15),
});

export const userPatch = Joi.object({
  role: Joi.valid(...ROLE_NAMES),
  // Only the person's own link confirms an address, so an Admin cannot set "unverified" or undo it.
  status: Joi.valid('active', 'suspended'),
});
