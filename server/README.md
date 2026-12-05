# SpaceNova API

Express, Mongoose and MongoDB. Accounts, profile, admin accounts, settings and the
audit log are done. The other areas are added next to them, one folder each.

## Start it

```bash
cp .env.example .env     # then fill in JWT_SECRET, the file says how
docker compose up -d     # MongoDB and Mailpit
npm run seed             # demo data; replaces everything in the database
npm run server           # http://localhost:4000, restarts when a file changes
npm run dev              # http://localhost:5173, sends /api to the server
```

Mails arrive at http://localhost:8025. **Without Docker:** any MongoDB on port 27017
works, and an empty `SMTP_URL` prints the mails in the terminal.

`npm test` needs none of this. It downloads its own MongoDB the first time and starts it
in memory.

## Add a module

Make a folder in `server/modules`. `app.js` mounts every folder that has a
`routes.js`, so no shared file changes.

| File | What it does |
| --- | --- |
| `routes.js` | Reads the request and answers. Default export: a router. No database calls. |
| `service.js` | Talks to the database. Never sees `req` or `res`. |
| `schema.js` | Mongoose models and Joi schemas. |
| `seed.js` | Optional. Replaces the starter seed of your own collections (see `modules/auth/seed.js`). |
| `<name>.test.js` | Vitest and Supertest. Starts with a freshly seeded database. |

```js
// server/modules/launches/routes.js
import { Router } from 'express';
import Joi from 'joi';
import { send } from '../../lib/envelope.js';
import { paging } from '../../lib/query.js';
import { validate } from '../../lib/validate.js';
import { listLaunches } from './service.js';

const router = Router();
export default router;

const query = Joi.object({ q: Joi.string().trim().allow(''), ...paging(20) });

router.get('/launches', validate(query, 'query'), async (req, res) => {
  const meta = { source: 'launch-library', sourceLabel: 'Launch Library 2', kind: 'provider' };
  send(res, await listLaunches(req.input), meta);
});
```

```js
// server/modules/launches/launches.test.js
import { expect, test } from 'vitest';
import { api } from '../../test/helpers.js';

test('a guest reads the launches', async () => {
  const { body } = await api.get('/api/launches').query({ pageSize: 5 }).expect(200);
  expect(body.data.rows).toHaveLength(5);
});
```

## Helpers

| Helper | Where | Use |
| --- | --- | --- |
| `requireCapability('research')` | `lib/auth-context.js` | 401 for a guest, 403 for the wrong role. Capabilities: `observe`, `research`, `engineering`, `admin` (`src/lib/capabilities.js`). |
| `req.user` | set for you | `{ id, role, name, email }`, or `undefined` for a guest. |
| `validate(joiSchema, 'body' or 'query')` | `lib/validate.js` | Puts the checked value on `req.input`. Malformed gets a 400, a broken rule a 422 with `fields`. |
| `send(res, data, meta)` | `lib/envelope.js` | Answers with `{ data, meta }`. |
| `throw new ApiError(message, { status, code, fields })` | `lib/errors.js` | Becomes `{ error: { status, code, message, fields } }`. |
| `paging`, `textFilter`, `findPage` | `lib/query.js` | List routes with search and pages, in the shape the tables read. |
| `getSettings()` | `lib/settings.js` | The thresholds in force. |
| `writeAudit({ actorId, action, targetRef, detail })` | `lib/audit.js` | One entry. Pass ids, never names or addresses: entries cannot be removed. |
| `sendMail({ to, subject, text, html })` | `lib/mail.js` | The templates are in `lib/mail-templates.js`, the workspace invitation too. |
| `onUserDeleted(async (userId) => { ... })` | `lib/events.js` | Call it once when your module loads, and delete that person's records in it. |

## Good to know

- **Give every `router.use` a path.** All routers are mounted at `/api`, so a
  `router.use(requireCapability('admin'))` would also lock the modules after yours.
- **Ids are strings**, as in the fixtures. Put `_id: { type: String, default: randomUUID }`
  in a schema.
- **Who am I in a test?** `.set('X-Dev-User', 'layla-haddad')`. The demo accounts are
  `layla-haddad` (Observer), `mohammed-essam` (Researcher), `nadia-petrova` (Engineer)
  and `omar-farouk` (Administrator). It works in development too, while `DEV_AUTH=true`.
- **Using a fixture module in Node?** Import `src/api/catalog.js` directly. `src/api/index.js`
  uses Vite features and only runs in the browser build.
- **No test sends mail.** `sendMail` is a mock there; `mailedToken(address)` returns the
  token of the newest link.
- **Locations (P3):** `SettingsContext` loads the locations once, when the page opens. With real
  accounts it has to load them again after sign-in.

## Switch a screen to the server

1. Write `src/api/http/<module>.js`. Its default export has the functions of the fixture
   module that the server now answers. The rest stay on the fixtures.
2. Set `VITE_API_<MODULE>=http` in your own `.env` and restart `npm run dev`.

```js
// src/api/http/launches.js
import { queryString, request } from '../request.js';

export default {
  list: (query = {}) => request('GET', `/launches${queryString(query)}`),
};
```

`request` refreshes the session on a 401 and tries once more. `admin` and `engineering` have
two owners, so they have a second switch each: `VITE_API_ADMIN_DATA` (file `admin-data.js`) and
`VITE_API_ENGINEERING_STATIONS` (file `engineering-stations.js`).

## On a real host

- The front end and the API share one address, for example with `/api` sent to the API. The
  cookies are `SameSite=Lax` and the front end calls `/api`.
- Exactly one HTTPS proxy stands in front of the API. It decides which visitor address the
  rate limit counts.
- Set `NODE_ENV=production`, a new `JWT_SECRET` and a real `SMTP_URL`. The server refuses to start
  without the last two, or with `DEV_AUTH=true`.
- Give the API a database user that may only `find` and `insert` in `auditlog`. The code already
  refuses changes; this stops everything else too.
- The session cookies are `Secure`. On a development machine that means `localhost`, not the
  address of the machine in the network, and not Safari, which refuses them without HTTPS.
