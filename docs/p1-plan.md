# Person 1 plan: accounts, security and administration

The job: replace the demo sign-in with real accounts, and give the other four a
server to build on. The task numbers are the ones in the completion plan.

## How I work

- One small piece at a time. Each piece ends with a test that passes.
- Plain Express, plain Mongoose. Two files per area do the work: `routes.js`
  reads the request, `service.js` talks to the database. No database call in a
  route (SRS 6.7.2).
- Reuse what the front end already has: `ApiError` and `envelope` from
  `src/api/client.js`, `DEFAULTS` from `src/engine`, `ROLES` and the fixtures
  from `src/mock`.
- The fixtures stay the default. Nothing changes for anybody until they set
  `VITE_API_<MODULE>=http` in their own `.env`.

## Order

| Step | Tasks | What I build | How I know it works |
| --- | --- | --- | --- |
| 1 | 1 | Starter kit: app, config, database, envelope, errors, helpers, seeder, docker-compose | A new module folder answers and is tested without touching a shared file |
| 2 | 2, 3, 4 | Register, verify, sign in, refresh, sign out, reset | A test for every branch |
| 3 | 5, 6 | Roles, profile, change password, delete account | 401, 403 and the user-deleted event are tested |
| 4 | 7, 8, 9 | Admin accounts, platform settings, audit log | The three screens work against the server |
| 5 | 10, 11, 12 | Mail, security, lint, CI | Mail shows in Mailpit; a bad request gets a 400; `npm run lint` passes |
| 6 | 13 | Switch the front end | Sign-up to account deletion in a real browser |

## Where it stands (3 December 2026)

All 13 tasks are written. `npm test` runs 82 tests, and the whole path from sign-up to
account deletion was checked in a browser against a real MongoDB.

| Task | State |
| --- | --- |
| 1 Starter kit | Done. The example module in `server/README.md` was mounted and tested without touching a shared file. |
| 2 Registration and verification | Done. Also checked in the browser with the mailed link. |
| 3 Sign-in, refresh, sign-out | Done. In the browser two calls that failed together shared one refresh. |
| 4 Password reset | Done. The link worked once and then failed. |
| 5 Roles | Done. 401, 403, and the server refuses to start in production with `DEV_AUTH`. |
| 6 Profile and deletion | Done on my side. Other tracks still have to register their handlers (see below). |
| 7 Admin accounts | Done. Suspending a signed-in account ended its session at once. |
| 8 Platform settings | Done. A change showed on the screen and in `getSettings()`. |
| 9 Audit log | Done. Append only, with search, filter and pages. |
| 10 Mail | Done over real SMTP, but **not seen in Mailpit**: Docker Desktop does not start on this machine. |
| 11 Security | Done. |
| 12 Tooling | Lint, formatting and tests run. **GitHub Actions and the secret scan have not run yet**: nothing is pushed. |
| 13 Front-end switch | Done for `VITE_API_AUTH` and `VITE_API_ADMIN`. Both are off by default. |

## Decisions

- **Session.** A 15-minute access token and a refresh token that changes on every
  use, both in `httpOnly`, `Secure`, `SameSite=Lax` cookies. The server also
  checks the session on each request, so signing out, suspending an account or
  changing a role works at once, not 15 minutes later.
- **Two tabs.** Two tabs can refresh at the same moment, so the token that was
  just replaced still works for 30 seconds. Any later use of an old token means
  it was copied, and ends the session.
- **Same answer.** Wrong password and unknown address look the same, and take
  the same time. So do the "forgot password" and "resend link" answers.
- **400 or 422.** A malformed request (bad JSON, wrong type, unknown field) gets a
  400. A well-formed value that breaks a rule gets a 422 with a message per field,
  which the forms already show.
- **Email change.** The new address takes over only after its link is opened, and
  asking for it needs the current password.
- **Audit log.** It stores account ids, not names or addresses, because entries
  can never be removed and a deleted person has to be forgotten. The names are
  looked up when the log is read.
- **Seeding.** `npm run seed` replaces the data, so it refuses a database that is
  not on this machine unless it is told `--force`.
- **One set of rules (SRS 6.7.4).** The Joi schemas on the server are the only rules
  for accounts and settings. The forms show the messages of the 422 answer and check
  nothing themselves.
- **Ten attempts a minute** are counted per address across every route that takes a
  password, a mailed link or a refresh token, not for each route.
- **The dev server answers this machine only.** The project folder now holds a `.env`
  with secrets, and Vite 5.4.8 had known ways to read such files over the network. Vite
  is 5.4.21 and `host: true` is gone. For a phone: `npm run dev -- --host`.
- **Prettier checks new code only.** `.prettierignore` lists the older front-end folders.
  Formatting them is one command per folder, in a commit of its own.

## What I do not do

- Two-factor sign-in: no track has it.
- `COOKIE_SECRET`: the access token is already signed and the refresh token is
  random, so signing the cookies again adds nothing.
- Winston: the console is enough until the API is hosted.

## I need from others

- P3 and P5 register `onUserDeleted` handlers. Until then, deleting an account
  removes my records and logs which collections still hold that person's data.
- P3 reloads the locations after sign-in: `SettingsContext` loads them only once.
- Somebody with owner rights on GitHub makes the CI check and one review required on
  `main` (SRS 6.7.7). The first secret scan may ask for an exception for the demo
  password in `.env.example` and for the passwords in the tests.

## Seen, not changed

- **Times marked "UTC" are the computer's local time.** `dateShort`, `timeShort` and
  `dateTime` in `src/lib/format.js` use local getters, so in Cairo every pass time on
  screen is two hours off its label. The choices "UTC or local time" and "metric or
  imperial" in the top bar are stored and then read by nothing (SRS 5.11.2). I fixed only
  the audit log, which is my screen.
- The sidebar scrolls away with the page on long screens (`lg:static` in `AppShell.jsx`).
- `npm audit` still warns about React Router, whose last fixes are in version 7, and about
  the development tools, whose fixes need Vite 6 or newer. Every address the app navigates
  to starts with a fixed path, so the router's redirect problems cannot be triggered here.
