import Joi from 'joi';
import { rules } from '../auth/schema.js';

export const profileBody = Joi.object({
  name: rules.name,
  institution: Joi.string()
    .trim()
    .max(120)
    .allow('')
    .messages({ 'string.max': 'Use at most 120 characters.' }),
  timezone: rules.timezone,
  email: rules.email,
  // Only needed when the address changes.
  currentPassword: rules.currentPassword.allow(''),
});

export const changePasswordBody = Joi.object({
  currentPassword: rules.currentPassword.required(),
  password: rules.password.required(),
  confirmPassword: rules.confirmPassword.required(),
});
