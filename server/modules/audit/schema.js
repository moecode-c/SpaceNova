import Joi from 'joi';
import { paging } from '../../lib/query.js';

export const auditQuery = Joi.object({
  q: Joi.string().trim().max(100).allow(''),
  action: Joi.array().items(Joi.string().max(60)).single().default([]),
  ...paging(20),
});
