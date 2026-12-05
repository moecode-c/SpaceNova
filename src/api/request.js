/** Calls to the server, for the modules in src/api/http. */

import { ApiError } from './client.js';

async function send(method, path, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError('The server cannot be reached. Check your connection and try again.', {
      status: 0,
      code: 'network',
    });
  }

  const answer = await response.json().catch(() => null);
  if (response.ok && answer) return answer;
  // Without a JSON error it was not the API that answered, but for example a proxy with no server behind it.
  const { message, ...details } = answer?.error ?? {
    message: 'The server is not answering. Try again in a moment.',
    status: response.status,
    code: 'unavailable',
  };
  throw new ApiError(message, details);
}

let refreshing = null;

/** Requests that fail at the same moment share one refresh. */
function refreshSession() {
  refreshing ??= send('POST', '/auth/refresh').finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/**
 * Call the API and return its { data, meta } envelope, or throw an ApiError.
 * When the session has run out it is refreshed and the call is made once more. When it cannot be
 * refreshed, the window event "spacenova:signed-out" tells AuthContext.
 */
export async function request(method, path, body) {
  try {
    return await send(method, path, body);
  } catch (error) {
    if (error.code !== 'unauthenticated') throw error;
  }
  try {
    await refreshSession();
  } catch (error) {
    if (error.status === 401) window.dispatchEvent(new Event('spacenova:signed-out'));
    throw error;
  }
  return send(method, path, body);
}

/** { q: 'a', role: ['user', 'admin'] } as "?q=a&role=user&role=admin". Empty values are left out. */
export function queryString(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of [value].flat()) {
      if (item !== undefined && item !== null && item !== '') search.append(key, item);
    }
  }
  return `?${search}`;
}
