# Plan: sign-in, search and a user menu

This plan builds the change described in `intent.md`. `docs/spec.md` and its area files already describe the finished product (U1 to U11, N1 and N7 to N12, M1 and M6, C1 to C10, Q1 to Q3, the settings, the data model, the API and the security and testing sections), so the build follows the spec and this plan says how. Where building it shows the spec needs a correction, the correction is made in the same change, before it's finished.

The work runs in three phases: sign-in and the database, then search, then the user menu. The files are split into six parts. No file belongs to more than one part, so each part can be built by a different agent. A part that owns a wiring file, such as `main.py` or `Shell.tsx`, makes every change that file needs, in whichever phase it falls, so some parts have work in more than one phase.

## Files that change

### What the parts agree on

These are fixed before anyone starts, so the parts can be built side by side without waiting on each other.

- **Settings:** `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, as the spec's settings table says. `DATABASE_URL` replaces today's `ACCOUNTABLE_DB` everywhere, the tests included. Only `scripts/dev.mjs`, `scripts/start.mjs`, `scripts/data.mjs` and `npm run build` read `.env`. They load it with Node's own `process.loadEnvFile` or `--env-file-if-exists`, and a value already in the environment wins, which is how Render's settings take effect. Nothing in `backend/` reads `.env`, and the test scripts never load it.
- **The token:** a Supabase access token, an ES256 JWT, sent as `Authorization: Bearer`. The backend accepts it only if the signature checks out against the keys at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, it hasn't expired, `aud` and `role` are `authenticated`, and `is_anonymous` isn't true. The person is `sub`, `email` and `user_metadata.display_name`, falling back to `full_name` and then `name`, because the dashboard's Display name has been stored under each of these at different times.
- **The stand-in for Supabase Auth** (`scripts/auth-stand-in.mjs`) answers the routes `@supabase/auth-js` uses: `POST /auth/v1/token?grant_type=password`, `POST /auth/v1/token?grant_type=refresh_token`, `GET /auth/v1/user`, `POST /auth/v1/logout` and `GET /auth/v1/.well-known/jwks.json`, with Supabase's reply shapes and CORS headers. It signs with an ES256 key it makes when it starts, so no key is ever in the repo. For the tests it also has `POST /stand-in/users` to add or rename a person, `POST /stand-in/remove` to remove one, so their next renewal fails, and a short token lifetime when asked for one, to test renewal.
- **Replies:** every organization, contact, deal and activity in a reply, the timeline's activity entries included, carries `created_at`, `created_by_name`, `updated_at` and `updated_by_name`. A name is null for sample data. `GET /api/search?q=` replies `{ organizations: [{id, name}], contacts: [{id, name, organization_name}], deals: [{id, name, organization_name}] }`.
- **The browser's sign-in:** `frontend/src/lib/auth.ts` exposes `useSession()` (signed in, signed out, or not known yet), `accessToken()`, `signIn(email, password)`, `signOut()`, `onSignedOut(listener)` and `useSignedInPerson()` (`{ name, email }`, the shown name worked out the same way as the backend's). `frontend/src/lib/people.ts` exposes `initials(name)`.
- **Slots:** `Shell` takes `search` as a slot, which `App.tsx` fills with `crm/Search.tsx`, so `components/` still imports nothing from `crm/`. `Shell` renders `components/AccountMenu.tsx` itself.

### New dependencies

Each is something the intent says needs a case made for it.

| Package | Where | Why |
|---|---|---|
| `psycopg[binary]` 3 | backend | SQLAlchemy needs a driver to reach Postgres. The binary wheel brings its own libpq, so Render's build needs nothing installed on the machine. |
| `PyJWT[crypto]` | backend | Checks the token's ES256 signature against Supabase's published keys, and `PyJWKClient` fetches and caches those keys. Writing signature checks by hand is exactly what not to hand-roll. The other way, asking Supabase about every request, would add a round trip to every request and fail when Supabase is slow. |
| `@supabase/auth-js` | frontend | Supabase's own sign-in client: it stores the session, renews it before it expires and keeps tabs in step. It's the sign-in part of `@supabase/supabase-js` on its own, without the database, storage and realtime clients Accountable must never use from the browser. Doing this with `fetch` would mean writing renewal and cross-tab handling ourselves. |

No package is added for the theme, the menu or search: Radix's dropdown menu is in `radix-ui`, and `cmdk` is already installed. The stand-in uses Node's built-ins only.

### Part A: Backend (phase 1, plus one line in phase 2)

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `psycopg[binary]` and `PyJWT[crypto]`. |
| `backend/accountable/db.py` | Reads `DATABASE_URL`, defaulting to `sqlite:///data/accountable.db`, and makes the engine for SQLite or Postgres, with `pool_pre_ping` on Postgres because Supabase's pooler drops idle connections. `is_local_sqlite()` for `cli.py`. `BigId`, a BigInteger that stays `INTEGER` on SQLite so ids keep SQLite's `AUTOINCREMENT`. `enable_row_level_security(table)`, a no-op on SQLite. On SQLite, `lower` is replaced with Python's `str.lower` in the connect event, so it folds the same letters Postgres does. On Postgres, `writing()` also takes a transaction-level advisory lock, so a write from Render and one from someone's `npm run dev` still go one at a time. `prepare_database` builds and fills a new Postgres database in one transaction, under the same lock, where "new" means no `alembic_version` table. |
| `backend/accountable/auth.py` (new) | The `users` table. `check(request)`, which reads and verifies the token, and refuses with 401 "Sign in to continue." `current_user`, the dependency the write routes use. Saves a person to `users` when they're new or their email or name has changed, with an in-process copy so most requests write nothing. Imports nothing from `crm/`. |
| `backend/accountable/main.py` | Middleware for every `/api` path that runs `auth.check` first, before the JSON-only check and before routing, so a signed-out request gets 401 before any 415, 404 or 422. Trusted hosts add `RENDER_EXTERNAL_HOSTNAME` when Render sets it. Serves `frontend/dist` when it exists, with the app's page for any address outside `/api` that isn't a built file. Warms the signing keys at startup. Phase 2: adds the `search` router. |
| `backend/accountable/cli.py` | Refuses before asking anything, with C7's words, unless `db.is_local_sqlite()`. The wipe and fill leave `created_by` and `updated_by` blank. |
| `backend/accountable/migrations/env.py` | Imports `auth` too, so `users` is on the metadata. Adds offline mode, so a test can render the migrations as Postgres SQL without a database. |
| `backend/accountable/migrations/versions/0001_first_tables.py` | Ids, values, positions and their foreign keys use `db.BigId`. This renders exactly the same SQL on SQLite, so existing local databases are unaffected, and makes them 64-bit on a new Postgres database, which has never run this migration. |
| `backend/accountable/migrations/versions/0002_ids_are_never_reused.py` | Runs only on SQLite. On Postgres, rebuilding a table that others link to would fail, and Postgres never reuses ids anyway. |
| `backend/accountable/migrations/versions/0003_people.py` (new) | Adds `users`, and `created_by` and `updated_by` with their indexes on the four record tables. Turns row level security on for every table, `alembic_version` included, because Supabase's Data API can see that too. |
| `backend/accountable/crm/tables.py` | `db.BigId` where 0001 now uses it. `created_by` and `updated_by`, foreign keys to `users.id`. |
| `backend/accountable/crm/schemas.py` | `created_by_name` and `updated_by_name` on Organization, Contact, Deal, Activity and the timeline entry. |
| `backend/accountable/crm/rules.py` | `add_deal` and the stage-change functions take `by`, set `updated_by` on the deal, and on the contact when a win makes them a customer. |
| `backend/accountable/crm/timeline.py` | Activity entries carry `created_by_name`. |
| `backend/accountable/crm/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Every insert sets `created_by` and `updated_by`, every update sets `updated_by`, from `current_user`. Reads join `users` twice for the two names. A delete that blanks a link leaves `updated_by` alone. |
| `backend/tests/conftest.py` | The guard reads `DATABASE_URL` and refuses anything but a SQLite file outside `data/`. Makes one ES256 test key per session, points `auth` at it instead of `SUPABASE_URL`, and the `api` fixture sends a signed token by default. A `token(...)` helper makes expired, wrong-key, anonymous and other bad tokens. |
| `backend/tests/test_auth.py` (new) | See Proof. |
| `backend/tests/test_people.py` (new) | See Proof. |
| `backend/tests/test_serving.py` (new) | See Proof. |
| `backend/tests/test_every_route.py` | Every route, with every bad token, gets 401 before validation, including with a bad body, the wrong content type and an unknown `/api` address. |
| `backend/tests/test_security.py` | The Render host is trusted only when Render names it. |
| `backend/tests/test_db.py`, `test_migrations.py`, `test_cli.py` | `DATABASE_URL`; the Postgres SQL checks; the refusal. |
| `backend/tests/test_records_api.py`, `test_timeline.py`, `test_move.py`, `test_rules.py`, `test_delete.py`, `test_sample_data.py`, `test_layout.py` | The new `by` argument and reply fields, and the checks listed in Proof. |
| `e2e/security.spec.ts` | Every route refuses a signed-out request through the Vite address too. The reads that expected 200 send a token. |

### Part B: Running, deploying and the test harness (phase 1)

| File | Change |
|---|---|
| `scripts/auth-stand-in.mjs` (new) | The stand-in described above. Node built-ins only. Started by `dev.mjs --local` and by `test-servers.mjs`, one per Playwright worker. |
| `scripts/auth-stand-in.test.mjs` (new) | See Proof. |
| `scripts/setup.mjs`, `scripts/setup.test.mjs` | `loadSettings()` reads `.env` if it's there, and `missingSetting(env)` names a missing Supabase setting and where to find it in Supabase's dashboard. |
| `scripts/dev.mjs` | Loads `.env` and stops on a missing setting. `--local` (`npm run dev:local`) ignores `.env`, uses `sqlite:///data/accountable.db`, starts the stand-in and prints the test account. Waits for the backend by any reply from `/api/meta`, a 401 included, since it now needs a sign-in. |
| `scripts/start.mjs` (new) | `npm start`: loads `.env`, stops on a missing setting, runs uvicorn on `PORT` (Render's) or 8765, on `0.0.0.0` only when Render sets `RENDER`. The migrations run in the backend's startup. |
| `scripts/data.mjs` | Loads `.env`, so the refusal sees the real `DATABASE_URL`. |
| `scripts/test.mjs` | The environment for every test runner comes from `testEnv(process.env)`, which removes `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` and sets the test values, so whatever is in the shell or `.env` can't reach a test. |
| `scripts/test-plan.mjs`, `scripts/test-plan.test.mjs` | `testEnv`. Each worker's stack gains an `authPort`, from 9000. |
| `scripts/test-servers.mjs` | Starts each worker's stand-in before its backend, and passes the stand-in's address as `SUPABASE_URL`. Waits on `/api/meta` by any reply. |
| `package.json` | `dev:local`, `build` (`vite build frontend`, with `.env` loaded if it's there), `start`. |
| `render.yaml` (new) | One free web service. Build: install uv, `uv sync --frozen`, `npm ci`, `npm run build`. Start: `npm start`. Health check on `/`. Names `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with `sync: false`, so their values are entered in Render. |
| `.env.example` (new) | The three settings with no values. |
| `eslint.config.js`, `.prettierignore` | Ignore `frontend/dist`, if they don't already, so a local build can't fail `npm run check`. |
| `playwright.config.ts` | The real-data guard reads `DATABASE_URL`, and refuses anything that isn't a SQLite file outside `data/`. |
| `e2e/fixtures.ts` | A worker-scoped sign-in through the stand-in. Pages start signed in, by putting the session where `auth-js` keeps it before the page loads. `test.use({ signedIn: false })` starts a test signed out. The `request` fixture becomes a context that sends the token, so the page itself never gets the header for free, which would hide a frontend that forgot it. The outside-request check is unchanged, and proves nothing reaches Supabase. |
| `e2e/helpers.ts` | `DATABASE_URL` for the CLI. `signInAs(page, person)` and `standIn` helpers to add, rename and remove people. |
| `e2e/dashboard.spec.ts` | Its one `page.request` read goes through the signed-in `request`. |
| `.claude/agents/ui-check.md` | Uses `npm run dev:local` and signs in with the stand-in's test account. |

### Part C: The frontend's frame, sign-in and people (phases 1, 2 and 3)

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | Add `@supabase/auth-js`. |
| `frontend/vite.config.ts` | Defines exactly the two browser settings, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, from the environment, and no others, so no other setting can reach the bundle. A build without them stops with the same message as `npm run dev`. Adds `@supabase/auth-js` to `optimizeDeps`. |
| `frontend/src/lib/auth.ts`, `auth.test.ts` (new) | The sign-in described above, over `GoTrueClient`. |
| `frontend/src/lib/people.ts`, `people.test.ts` (new) | `shownName` and `initials`. |
| `frontend/src/lib/api.ts`, `api.test.ts` | Sends the token on every request. A 401 ends the session, which shows the sign-in screen and keeps the address. |
| `frontend/src/components/SignIn.tsx`, `SignIn.test.tsx` (new) | The sign-in screen in [people.md](../../specs/people.md#screen): one send however fast the button is pressed, the mismatch message, and a can't-reach-Supabase message that keeps what was typed. |
| `frontend/src/App.tsx`, `App.test.tsx` | Phase 1: a gate that shows nothing until the session is known, the sign-in screen when signed out, at whatever address was asked for, and the app when signed in. Clears TanStack Query's cache whenever the session ends, whether by signing out or by a failed renewal. Phase 2: passes `<Search />` to `Shell`. |
| `frontend/src/components/Shell.tsx`, `Shell.test.tsx` | Phase 2: a `search` slot between the sections and the date. Phase 3: `AccountMenu` in place of `ThemeToggle`. |
| `frontend/src/crm/queries.ts` | The new reply fields on its types. |
| `frontend/src/crm/RecordLayout.tsx` | The Added and Last changed lines, leaving the second out when the record hasn't changed since. |
| `frontend/src/crm/Timeline.tsx`, `Timeline.test.tsx` | "Added by" under an activity's description, and nothing on stage-change entries. |
| `frontend/src/crm/pages/Organization.test.tsx`, `Contact.test.tsx`, `Deal.test.tsx` | The two lines on each record page. |
| `frontend/src/test-utils.tsx` | Renders signed in by default, with a signed-out option. |
| `e2e/auth.spec.ts` (new) | Phase 1: U1 to U5. Phase 3: signing out, U6. |
| `e2e/people.spec.ts` (new) | U7 to U9. |
| `e2e/quality.spec.ts` | The sign-in screen in the console and keyboard checks. Its `page.request` read goes through the signed-in `request`. |

### Part D: Search (phase 2)

| File | Change |
|---|---|
| `backend/accountable/crm/routers/search.py` (new) | `GET /search`. Each group is `lower(name)` containing `lower(q)`, with `%` and `_` escaped, sorted by name, limit 5, and the organization's name joined for contacts and deals. `q` is 1 to 100 characters. Its reply models sit here, since nothing else uses them. |
| `backend/tests/test_search.py` (new) | See Proof. |
| `backend/tests/test_limits.py` | Search at the Q1 limits. |
| `frontend/src/crm/Search.tsx`, `Search.test.tsx` (new) | The box and its results, with `cmdk` and Radix Popover as the record pickers use them. Asks after a 150ms pause, and its query key is the text, so TanStack Query drops a reply for older text. The matching part of each name is bold. |
| `e2e/search.spec.ts` (new) | N9 to N12. |
| `e2e/stress.spec.ts` | The top bar's search replies in under 200ms at the limits. |

### Part E: The menu and the theme (phase 3)

| File | Change |
|---|---|
| `frontend/src/components/AccountMenu.tsx`, `AccountMenu.test.tsx` (new) | The initials button labelled "Account menu", and a Radix dropdown with the name and email, Light, Dark and System, and Sign out. |
| `frontend/src/components/ThemeToggle.tsx`, `ThemeToggle.test.tsx` | Deleted. |
| `frontend/src/lib/theme.ts`, `theme.test.ts` | `Theme` is `light`, `dark` or `system`, still under the `accountable-mode` key, and anything else stored reads as System. `applyTheme` resolves System from `prefers-color-scheme` and, while System is chosen, follows the device when it changes. Storage that refuses still changes the page. |
| `frontend/index.html`, `frontend/src/theme-script.test.ts` | The inline script resolves System from the device too, and the test checks it still agrees with `theme.ts`. |
| `frontend/src/styles.css` | Only if the menu needs a style the tokens and existing classes don't give. |
| `e2e/theme.spec.ts` | Uses the menu in place of the toggle, and covers System following an emulated device change. |

### Part F: Docs (last)

| File | Change |
|---|---|
| `docs/STATUS.md` | This change's progress, and the run instructions the spec asks for: filling in `.env` from Supabase's dashboard, adding people, turning sign-ups off, the session pooler's address, `npm run dev` and `dev:local`, deploying to Render and entering the settings there. |
| `docs/TECH_STACK.md` | Supabase and Render are now, not later. |
| `docs/spec.md` and `docs/specs/*.md` | Any correction the build shows is needed, for example naming the new packages in [Libraries](../../specs/architecture.md#libraries) and `scripts/start.mjs` in the folder layout. Every list or table the change touches is checked against the code. |

## Order of work

Each phase ends with `npm run check` passing before the next one starts.

### Phase 1: sign-in and the database

Parts A, B and C work side by side against the agreements above.

1. **A:** `DATABASE_URL`, the Postgres engine, `BigId`, the 0001 and 0002 changes, and the guard in `conftest.py`. The migration tests render the Postgres SQL. `cli.py`'s refusal.
2. **B, at the same time:** the stand-in and its tests, `testEnv`, the worker stacks, `test-servers.mjs`, then `dev.mjs`, `dev:local`, `start.mjs`, `render.yaml` and `.env.example`.
3. **A:** `auth.py`, the middleware, the `users` table, migration 0003 with row level security, then who added and changed each record, through `rules.py`, the routers, `timeline.py` and the schemas. Serving the built frontend, and the Render host.
4. **C, at the same time:** `auth.ts`, `people.ts`, the token in `api.ts`, `SignIn.tsx`, the gate in `App.tsx`, then the Added and Last changed lines and "Added by", tested against the reply fields agreed above.
5. **B:** the signed-in fixtures and helpers, once A's check and C's sign-in are in, so the existing end-to-end tests run signed in. Then **C** writes `auth.spec.ts` (U1 to U5) and `people.spec.ts`, and **A** updates `security.spec.ts`.
6. **By hand**, once: a real Supabase project with sign-ups off and a person added, `npm run build` then `npm start` against it. Sign in, add a record, see your name on it, sign in as a second person in another browser, and check a real token's claims match what `auth.py` reads. This is the first time anything runs on Postgres, so it happens here rather than at the end.

### Phase 2: search

1. **D:** the search route and its tests, then `Search.tsx` and its tests, against the agreed reply.
2. **A** adds the `search` router to `main.py`. **C** adds the `search` slot to `Shell` and passes `<Search />` from `App.tsx`.
3. **D:** `search.spec.ts`, and search in `stress.spec.ts` and `test_limits.py`.

### Phase 3: the user menu

1. **E:** `theme.ts` with System, the inline script, `AccountMenu.tsx` and their tests.
2. **C** puts `AccountMenu` in `Shell` in place of `ThemeToggle`, and **E** deletes `ThemeToggle` and updates `theme.spec.ts`. **C** adds signing out to `auth.spec.ts`.

### Finish

1. **F:** `docs/STATUS.md`, `docs/TECH_STACK.md` and the spec corrections.
2. `npm run check`, then the ui-check subagent on `npm run dev:local`, signed in and out, in light, dark and System, at 1440 by 900 and 1280 by 720.
3. The success criteria by hand, criterion 6 against Supabase, then deploy to Render and sign in at its `onrender.com` address.
4. Review with the reviewer subagent, fix what it finds, then follow `docs/IMPROVE.md` before the merge.

## Risks

1. **Anyone could sign up.** Supabase's sign-up endpoint works with the publishable key, which is in every browser, so with sign-ups on anyone could make an account and read everything, whatever the app's screens offer. Turning off "Allow new users to sign up" in Supabase's Auth settings is a required setup step in `docs/STATUS.md`, and it's part of the by-hand check. The backend also refuses anonymous sign-ins.
2. **The tests never run on Postgres** (decision 13). Three things are known to differ, and each is handled: 0002's table rebuild would fail on Postgres, so it runs on SQLite only; Postgres's `INTEGER` is 32-bit, so `BigId`; SQLite's `lower` folds only A to Z, so it's replaced with Python's. Rendering the migrations as Postgres SQL in a unit test catches the types, the check constraint and row level security without a database. Anything else shows up in phase 1's by-hand run, which is why that comes before search and the menu, not at the end.
3. **Editing migration 0001.** Changing a migration that has already run is normally wrong. Here it renders the same SQL on SQLite, which a test proves, so existing local databases see no change, and Postgres has never run it. The alternative, a later migration that changes the types on Postgres only, would leave 32-bit columns between the two.
4. **The stand-in could drift from Supabase.** The tests only ever see the stand-in, so a reply shape it gets wrong would pass every test and fail in use. Its replies are copied from what `@supabase/auth-js` reads, its tests drive it with the real `GoTrueClient`, and the by-hand run against Supabase in phase 1 is the check that matters.
5. **A Supabase project signing with the old shared secret.** `auth.py` checks ES256 against published keys. A project still on the legacy HS256 secret publishes no keys, and every request would be refused. `docs/STATUS.md` says to use the asymmetric signing keys, which new projects have, and `npm start` reports clearly if the key list is empty.
6. **A 422 or 415 before the 401.** FastAPI reads a JSON body before it runs a route's dependencies, and the JSON-only middleware runs before routing, so a check written as a dependency would answer some signed-out requests with 422 or 415. The check is middleware that runs first, and `test_every_route.py` sends bad bodies and the wrong content type without a token to prove it.
7. **Readiness checks break.** `dev.mjs` and `test-servers.mjs` wait for `/api/meta` to answer 200, which it never will again. Both treat any reply from the backend as ready.
8. **Tests reaching Supabase.** Everything that keeps the tests local is in one place, `testEnv`, which removes the real settings rather than trusting they're absent, plus the guards in `conftest.py` and `playwright.config.ts`, which refuse anything but a SQLite file outside `data/`. The end-to-end fixture fails any request that leaves the computer.
9. **A test that passes because the page got the token for free.** Playwright's `extraHTTPHeaders` would add the token to the page's own requests and hide a frontend that never sends it. The token goes only on the test's own `request` context.
10. **Two writers on one database.** Today's write lock is per process. Render and someone's `npm run dev` share Supabase, so on Postgres every write also takes an advisory lock, and the first-start build takes it too, so two first starts can't both fill the database.
11. **Supabase's connection addresses.** Render's free plan has no IPv6, and Supabase's direct connection address is IPv6 only. `DATABASE_URL` must be the session pooler's address, which `docs/STATUS.md` says. The transaction pooler would also break psycopg's prepared statements.
12. **Render's build needs both Node and uv.** Render's Python runtime is expected to have Node, and the build installs uv itself. Check Render's current docs when writing `render.yaml`. If it doesn't, the fallback is a Dockerfile, which would be a new file in Part B.
13. **Sign-in flicker and lost addresses.** `auth-js` reads the stored session asynchronously, so the gate shows nothing until it knows, rather than flashing the sign-in screen at someone already signed in. The gate never navigates, so the address asked for survives signing in.
14. **The old theme key.** People who used the toggle have `light` or `dark` stored. They keep that choice, and everyone else starts on System, as N8 says.
15. **Slow unit tests.** Each unit test must run in under a second. Test keys are made once per session, nothing fetches signing keys over the network in a unit test, and the stand-in's tests run it in the same process on a free port.
16. **Library versions.** Check the current docs for `@supabase/auth-js`, PyJWT and psycopg rather than memory, as the spec asks for the other recent packages.

## Proof

Every test below runs in `npm test`, needs nothing in `.env`, and never reaches Supabase or the internet.

### Backend unit tests (pytest)

- `test_auth.py`: a valid token is accepted and the person comes from it; no token, an expired one, one signed with another key, one for the wrong audience, an anonymous one and a malformed header each get 401 and "Sign in to continue."; a `user_id` or similar in the body, the address or a header is never used as the person.
- `test_every_route.py`: every route in the app, found from the app itself, gets 401 for each bad token above, before validation, with a bad body, with the wrong content type, and at an unknown `/api` address.
- `test_people.py`: adding sets both names; editing sets only the last changer; moving a deal and a win that makes its contact a customer set the changer on both; ticking a follow-up done sets it on the activity; a link blanked by a delete changes nobody; a changed display name shows on every record after that person's next request; a person with no display name shows by email; sample records show null names; a removed person keeps their name.
- `test_security.py`: the Render host is trusted only when `RENDER_EXTERNAL_HOSTNAME` names it.
- `test_serving.py`: with a built frontend, `/` and any app address get the app's page, built files are served, and `/api` addresses are never answered with the page.
- `test_migrations.py`: the migrations build the same tables as the metadata, `users` included; rendered as Postgres SQL, every id, value, position and foreign key is `BIGINT`, and every table, `alembic_version` included, has row level security on; 0001 renders the same SQLite SQL as before; 0002 does nothing on Postgres.
- `test_db.py`: `DATABASE_URL` picks the database and defaults to `data/accountable.db`; `lower` folds accented capitals on SQLite as Postgres does.
- `test_cli.py`: seed and empty refuse a Postgres address and anything but a local SQLite file, with C7's words, before asking anything, and change nothing.
- `test_search.py`: part of a name in any case finds an organization, a contact and a deal; groups are sorted by name and stop at 5; `%` and `_` are taken literally; contacts and deals carry their organization's name, or null; an empty or over-long `q` is a 422.
- `test_limits.py`: search replies in under 200ms at the Q1 limits.
- `conftest.py`'s guard: refuses a `DATABASE_URL` that isn't a SQLite file outside `data/`.
- The existing tests, updated for the `by` argument and the new fields, still pass.

### Frontend and script unit tests (Vitest)

- `lib/auth.test.ts`: signing in, a mismatch, Supabase unreachable, the session ending by sign-out and by failed renewal, and `useSignedInPerson` falling back to email.
- `lib/people.test.ts`: initials for two words, three words, one word and an email.
- `lib/api.test.ts`: the token on every request; a 401 ends the session.
- `components/SignIn.test.tsx`: one send for a double click; the mismatch message; the can't-reach message keeping what was typed; the "No account?" line.
- `App.test.tsx`: signed out, every address, the not-found one included, shows the sign-in screen and keeps the address; signing in opens that address; the session ending clears the cache.
- `crm/Timeline.test.tsx` and the three record page tests: "Added by"; Added and Last changed, with Last changed left out when nothing has changed; "Sample data"; nothing on stage-change entries.
- `crm/Search.test.tsx`: groups, the empty message, bold matches, arrow keys, Enter, Escape, choosing a result opens it and clears the box, a failed search says so and typing again retries, and a slow reply for older text is dropped.
- `components/AccountMenu.test.tsx`: the label, the name and email, the current theme marked, keyboard use, Escape and a click elsewhere closing it, Sign out.
- `components/Shell.test.tsx`: the search slot and the menu button, on the not-found page too.
- `lib/theme.test.ts`: Light, Dark and System; System following a device change and Light and Dark ignoring it; refused storage still changes the page and opens on System after a reload.
- `theme-script.test.ts`: the inline script agrees with `theme.ts`, System included.
- `scripts/auth-stand-in.test.mjs`: driven by the real `GoTrueClient`, password sign-in, renewal, a removed person's renewal failing, and tokens that verify against its published keys.
- `scripts/test-plan.test.mjs`: `testEnv` replaces real settings, a Supabase `DATABASE_URL` included, with test values; each worker gets its own stand-in port.
- `scripts/setup.test.mjs`: each missing Supabase setting is named, with where to find it.

### End-to-end tests (Playwright)

- `auth.spec.ts`: signed out, every section, a record and an unknown address show the sign-in screen, and signing in opens the address asked for (U1); the "No account?" line (U2); the mismatch message, Supabase unreachable keeping what was typed, and a double click sending once (U3); still signed in after a reload, and a removed person sent to the sign-in screen at the same address on their next action (U4); signing out shows the sign-in screen, and nothing read before shows afterwards, even with the network watched (U6).
- `people.spec.ts`: two people through the stand-in; each record page and timeline shows who added and last changed it, a rename shows after the person's next request, and sample records show "Sample data" (U7 to U9, R6, A4).
- `security.spec.ts`: through the Vite address, every route refuses without a token.
- `search.spec.ts`: an organization, a contact and a deal found by part of a name in another case, the groups and their limit, the empty message, keyboard use, opening a record, and the tables' own search boxes unchanged (N9 to N12).
- `theme.spec.ts`: the menu by mouse and keyboard, the choice remembered after a reload and after signing out, System following an emulated device change, the sign-in screen following the theme, and no flash of light on a dark reload (N7, N8).
- `quality.spec.ts`: no console errors signed in or out, and the sign-in screen, search results and menu reachable by keyboard with a visible focus ring (Q2, Q3).
- `stress.spec.ts`: the top bar's search under 200ms at the limits (Q1).
- Every existing end-to-end test passes signed in, and the fixture fails any test whose page reaches past the computer, which proves the tests never touch Supabase.

### Against the success criteria

| Criterion | Proved by |
|---|---|
| 1. `npm run check` passes and never touches Supabase | `testEnv`'s test, the two database guards, the outside-request fixture, and running `npm run check` with and without a filled `.env` |
| 2. Signed out, every page and route refuses | `auth.spec.ts`, `App.test.tsx`, `test_auth.py`, `test_every_route.py`, `security.spec.ts` |
| 3. Every record and activity shows who added it | `test_people.py`, `people.spec.ts`, the Timeline and record page tests |
| 4. Search finds by part of a name in any case | `test_search.py`, `Search.test.tsx`, `search.spec.ts` |
| 5. The theme is remembered and System follows the device | `theme.test.ts`, `theme-script.test.ts`, `theme.spec.ts` |
| 6. The built app runs here as Render runs it | By hand: `npm run build` then `npm start` against Supabase, signed in as two people, then the same on Render |
