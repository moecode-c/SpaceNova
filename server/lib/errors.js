import { ApiError } from '../../src/api/client.js';

export { ApiError };

/** The answer for a path that no module serves. */
export function notFound(req) {
  throw new ApiError(`There is no ${req.method} ${req.path}.`, { status: 404, code: 'not_found' });
}

/** The one place where an error becomes a response. */
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  let known = error;
  if (!(error instanceof ApiError)) {
    // Express marks a request it cannot read (bad JSON, too large) with a 4xx status.
    if (error.status >= 400 && error.status < 500) {
      known = new ApiError('The request could not be read.', { status: error.status });
    } else {
      console.error(error);
      known = new ApiError('Something went wrong on the server.', {
        status: 500,
        code: 'internal',
      });
    }
  }
  const { status, code, message, fields } = known;
  return res.status(status).json({ error: { status, code, message, fields } });
}
