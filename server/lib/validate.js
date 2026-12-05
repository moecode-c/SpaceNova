import { ApiError } from './errors.js';

/** Joi error types that mean the request itself is malformed, not that a value breaks a rule. */
const MALFORMED = /^[a-z]+\.base$|^any\.required$|^object\.unknown$/;

/**
 * Check a value against a Joi schema and return the cleaned value.
 * A malformed value throws a 400, a value that breaks a rule a 422 with one message per field.
 */
export function check(schema, value) {
  const { value: clean, error } = schema.validate(value, { abortEarly: false });
  if (!error) return clean;

  const malformed = error.details.find((detail) => MALFORMED.test(detail.type));
  if (malformed) throw new ApiError(malformed.message, { status: 400, code: 'bad_request' });

  const fields = {};
  for (const { path, message } of error.details) fields[path.join('.')] ??= message;
  throw new ApiError('Check the details below.', { status: 422, code: 'validation', fields });
}

/** Middleware: check req.body (or req.query) and put the cleaned value on req.input. */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    req.input = check(schema, req[source] ?? {});
    next();
  };
}
