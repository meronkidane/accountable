# Quality, security and testing

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Quality

- **Q1.** At 1,000 contacts, 500 deals and 5,000 activities: the dashboard's data arrives in under 200ms, a table opens in under a second, a search keystroke in a table updates within 100ms, the top bar's search replies in under 200ms, and dragging a card stays smooth. These are measured on a local database, without the time it takes to reach Supabase. On a mid-range phone, with the same data, a table or list opens in under 2 seconds, a search keystroke updates within 200ms, swiping between pipeline stages keeps up with the finger, and a card held and dragged by touch stays smooth. The tests stand in for a mid-range phone with Chrome at phone size and its CPU slowed fourfold.
- **Q2.** No errors in the browser's console, on any screen, at any time, signed in or out.
- **Q3.** All controls can be reached by keyboard, with a visible focus ring, the sign-in screen, the search results, the menu, the bottom bar and each card's menu included. Everything works by touch as well as by mouse, following [N14](shell.md#requirements). Animations respect the system's reduced motion setting.
- **Q4.** Accountable supports the current and previous major versions of Safari on iPhone and iPad, Chrome on Android, and Chrome, Edge, Firefox and Safari on a computer, following decision 6.
- **Q5.** Text meets the same contrast rules in dark mode as in light mode, listed under [color tokens](design.md#color-tokens).
- **Q6.** Every screen, form, menu and warning, the sign-in screen included, works in light and dark mode at each of these sizes, with nothing cut off, overlapping or too small to read, and no page scrolling sideways. Resizing a window slowly from 2560px down to 320px never shows a broken layout on any screen.

| Screen | Size in px | Layout |
|---|---|---|
| Small phone | 320 × 568 | Compact |
| Typical phone | 390 × 844 | Compact |
| Phone on its side | 844 × 390 | Medium |
| Tablet | 768 × 1024 | Medium |
| Tablet on its side | 1024 × 768 | Wide |
| Laptop | 1366 × 768 | Wide |
| Desktop | 1920 × 1080 | Wide |
| Large monitor | 2560 × 1440 | Wide |

- **Q7.** On a touch screen, anything that can be tapped is at least 44 by 44px and tapping a field doesn't zoom the page. Pinch zoom works, text enlarged to 200% stays readable with nothing cut off, and nothing sits behind a notch, rounded corner or home bar, following [N14](shell.md#requirements).

## Security

Accountable is on the web, so anyone can reach it. Signing in is what keeps the data private:

- Every `/api` route refuses a request without a valid sign-in, following [U5](people.md#requirements). The backend takes the person from the checked token, never from the request body, a header of its own or the address.
- The browser holds only Supabase's publishable key. The database password lives in `DATABASE_URL`, in `.env` and Render's settings, and never reaches the browser or the repo.
- Supabase's own Data API would let anyone with the publishable key read and change any table it can see. Every table Accountable makes has row level security on with no policies, so only the backend's own database connection can reach the rows. A migration that adds a table turns it on in the same step.
- No cross-origin access is allowed, because the browser reaches the frontend and the API at one address. The backend's trusted host check accepts `localhost`, `127.0.0.1` and the service's own `onrender.com` address, which Render tells it.
- When working locally, the backend and Vite listen on the local machine only. The one exception is `npm run dev:local -- --wifi`, where Vite also listens on the computer's network addresses, following [C11](running.md#running-and-keeping-data): it runs only with sample data and the local stand-in, so the network can reach no real data and no real password, and the backend and the stand-in still listen on the local machine only, behind Vite. `npm run dev` refuses the option. Vite's CORS support is off, since by default it trusts pages on other local ports, and it serves only `frontend/` and the packages, since by default it serves the whole repo.
- The API accepts only JSON request bodies.
- Website links must be `http` or `https`, so a saved value can't run a script when clicked.
- Local database files and `.env` stay out of git, which `.gitignore` already handles, and `render.yaml` names its settings without their values.

## Testing

`npm test` runs a TypeScript type check, because Vite doesn't check types, then all three layers, and uses databases of its own. The tests never reach Supabase or the internet, need nothing in `.env`, and need no secrets in CI. Everything that keeps them local is in a few places: `testEnv` in `scripts/test-plan.mjs` gives every test runner the shell's environment with `DATABASE_URL` and every `SUPABASE_` setting removed and test values set, with `SUPABASE_URL` at `http://127.0.0.1:9`, where nothing listens, for the unit tests; nothing in the test scripts reads `.env`; and the guards in `backend/tests/conftest.py` and `playwright.config.ts` refuse a `DATABASE_URL` that isn't a SQLite file outside `data/`. Every unit test, old and new, runs in under a second on the project owner's computer, because CI runs on a much slower machine. The backend and frontend unit tests each fail if their coverage is under 80%: lines and branches for the backend, and statements, branches, functions and lines for the frontend. `frontend/src/main.tsx`, which only mounts the app, and the test helpers are left out of the frontend's figure.

`npm run check` runs these checks side by side, then `npm test`, and ends with a table of what passed:

- Prettier and ESLint across the TypeScript and JavaScript, with ESLint's recommended rules plus `typescript-eslint`'s, React Hooks' and jsx-a11y's recommended rules. Warnings count as failures.
- ruff format and ruff check across `backend/`, with ruff's default rules.
- A cyclomatic complexity of at most 15 per function: ESLint's `complexity` rule and ruff's `C901`.
- ty across `backend/`. The frontend's type check runs inside `npm test`.
- gitleaks over the git history and over the working folder. The working folder scan skips the git-ignored `.env`, which is where local secrets belong, and installed packages and test output.

`npm run check:quick` is the same without the end-to-end and speed tests. Neither one weakens a rule with a disable comment: code that breaks a rule gets fixed.

**Backend (pytest)**, on a fresh temporary SQLite database each test, signed in with tokens the tests sign with an ES256 key made once per run. `conftest.py` points `auth.py` at that key rather than at `SUPABASE_URL`, its `api` fixture sends a valid token, and its `token(...)` helper makes expired, wrong-key, anonymous and other bad ones:

- Every row of the stage rules, with today's date fixed, including hand-set probabilities and blank main contacts
- Delete outcomes and the counts in `delete-impact`
- Required fields, and the rules on blank links
- Dashboard figures against a small dataset with known answers, including month boundaries, an edited close date and a reopened deal
- The funnel, including skipped stages, a deal moved backwards, a lost deal and a deal added at Won
- All three timelines, with no duplicates
- Sample data meets every line of M3, including when seeded on the 1st of a month
- An emptied database stays empty after a restart
- Migrations build the same tables as `tables.py`, and, rendered as Postgres SQL without a database, make every id, value, position and foreign key `BIGINT` and turn row level security on for every table
- `DATABASE_URL` choosing the database, and `lower` folding accented capitals on SQLite as Postgres does
- The built frontend served for every app address, signed out, and never for an `/api` address
- Every route, found from the app itself, refuses a request with no token, an expired one, one signed with the wrong key, one for the wrong audience, an anonymous one and a malformed header, with a 401 before any validation, with a bad body or the wrong content type, and at an unknown `/api` address
- Who added and last changed each record and activity, including a stage change, a win that changes the contact, a ticked follow-up and a link blanked by a delete
- The `users` table picking up a changed display name, and a person with no display name shown by email
- Search: part of a name in any case, the three groups and their limit of 5, and `%` and `_` in the text taken literally
- Seed and empty refusing any database that isn't a local SQLite file

**Frontend (Vitest):** money and date formatting, including dates near midnight, expected revenue and board totals using the same cases as the backend, the deal form's stage behavior, the table's search and sort, signing in and out, the token on every request, the top bar's search, the menu and the theme. They render signed in by default, through a sign-in client of their own, and never reach Supabase. jsdom has no `matchMedia`, so `frontend/src/test-screen.ts` stands in for it: every test renders in the wide layout with a mouse in light mode unless it calls `setScreen` to ask for the compact or medium layout, touch or dark mode, and a test can change the screen partway through, as turning a device does. Vitest also runs the tests of the scripts in `scripts/`, the stand-in's driven by the real `GoTrueClient`, and of the reviewer subagent's hook in `.claude/hooks/`.

**End to end (Playwright Test)**, with the installed Chrome and Playwright's own WebKit, Safari's engine:

- Each Playwright worker has its own servers, on ports from 5200 and 8800, its own temporary database and its own stand-in for Supabase Auth on a port from 9000, with `reuseExistingServer` off. If they reused a server, they could attach to a running copy of the app and change real data.
- The stand-in, `scripts/auth-stand-in.mjs`, answers the routes `@supabase/auth-js` uses with Supabase's reply shapes, and requires the `apikey` header as Supabase does. It signs with an ES256 key it makes when it starts, so no key is ever in the repo, and has routes of its own for the tests to add, rename and remove people and to ask for short-lived tokens.
- Tests sign in through the stand-in with a test account, not anyone's real password. Most tests start signed in, through a session written under `accountable-auth` in Playwright's `storageState`, and `test.use({ signedIn: false })` starts a test signed out. The `request` fixture is a context that sends the worker's token, so the page never gets the token for free, which would hide a frontend that forgot it. `e2e/helpers.ts` has `standIn`, `newPerson`, `signInAs` and `requestAs` for tests with more than one person.
- Every test fails on any console error, and on any request to an address outside the computer. The second check proves the tests never touch Supabase. `e2e/start.spec.ts` also starts a copy of the app with every proxy setting pointed at a dead port, leaving out only `127.0.0.1` and `localhost`, where the stand-in plays Supabase.
- Drags use `page.mouse` with several small moves, because dnd-kit needs to see the pointer travel. Touch drags send touch events from the test, a start held past 250ms and then several small moves, because Playwright's touchscreen only taps. Tests also send quick touch swipes and scrolls across the board and check that no card moved.
- The whole suite runs in Chrome at 1440 by 900 in the `main` project, as before. Every test tagged `@devices` also runs in five more projects: `phone-chrome` and `phone-webkit` at 390 by 844 and `tablet-chrome` and `tablet-webkit` at 768 by 1024, all with touch on, and `laptop-webkit` at 1440 by 900 with a mouse. The tagged tests are all of `e2e/layouts.spec.ts`, `e2e/touch.spec.ts` and `e2e/problem.spec.ts`, and the phone and tablet parts of the pipeline, search, records, activities, dashboard, theme and quality specs. A test that needs touch skips the projects without it through the `needsTouch` fixture. `layouts.spec.ts` visits every screen at each size in [Q6](#quality) in both modes and fails if the page is wider than the window, if anything runs out of its panel, or if anything that can be tapped on a touch screen is smaller than 44 by 44px, leaving out a link inside a line of text as the [tap sizes](design.md#tap-sizes-and-safe-areas) allow. WebKit, like Safari, moves Tab between form fields only, so the keyboard checks run in Chrome. WebKit is fetched by `npm test`'s setup the first time, which needs an internet connection that once. Firefox and Edge are checked by hand, following decision 6.
- `npm test` notes every source file's modification time before and after the run, and its summary names any file that changed, since an edit during the run reloads the app under the end-to-end tests and fails tests with nothing wrong.
- A stress run fills a test database to the limits in Q1 and checks the timings. It runs last and alone, because timings need a quiet machine.
- Tests reach the app at 127.0.0.1, so a slow lookup of the name `localhost` can't stall them, and Chrome runs with `--disable-gpu`, because browsers compiling shaders side by side can hang on macOS.

| Area | Requirements | Where it's tested |
|---|---|---|
| Starting and landing on the dashboard | C1, C2, N1 to N5, M1 to M6 | `e2e/start.spec.ts` |
| Signing in and out, and every page and route refusing when signed out | U1 to U6, U10 | `e2e/auth.spec.ts`, `backend/tests/test_auth.py`, `backend/tests/test_every_route.py`, `frontend/src/lib/auth.test.ts`, `frontend/src/lib/api.test.ts`, `frontend/src/components/SignIn.test.tsx`, `frontend/src/App.test.tsx`, `scripts/auth-stand-in.test.mjs` |
| Who added and changed each record | U7 to U9, R6, A4, M6 | `e2e/people.spec.ts`, `backend/tests/test_people.py`, `frontend/src/crm/Timeline.test.tsx`, `frontend/src/crm/pages/Organization.test.tsx`, `Contact.test.tsx`, `Deal.test.tsx`, `frontend/src/lib/people.test.ts` |
| Tables, forms, delete, reset, empty | T1 to T9, F1 to F9, D1 to D3, C3 to C7 | `e2e/records.spec.ts`, `e2e/data.spec.ts`, `backend/tests/test_cli.py` |
| Search in the top bar | N9 to N12 | `e2e/search.spec.ts`, `backend/tests/test_search.py`, `frontend/src/crm/Search.test.tsx` |
| Contact filter and record pages | T6, R1 to R5 | `e2e/records.spec.ts` |
| Pipeline | P1 to P9, S1 to S6 | `e2e/pipeline.spec.ts` |
| Activities and timelines | A1 to A5, S2, H6 | `e2e/activities.spec.ts` |
| Dashboard figures | H1 to H8, S1 | `e2e/dashboard.spec.ts` |
| Look and brand | Visual design | Checked by eye against the chosen mockup |
| Five answers, two clicks on a laptop and a few taps on a phone | H9 | `e2e/problem.spec.ts`, at laptop and phone size, then see decision 7 |
| Real use | Everything | By hand, below |
| Console, keyboard, browsers | Q2, Q3, Q4 | `e2e/quality.spec.ts`, its walk through every screen in Chrome and WebKit, and its keyboard checks in Chrome at laptop and phone size; every test fails on a console error, in every project |
| The three layouts, the navigation in each, no sideways scrolling, tap sizes, and keeping your place when the window resizes | N3, N13 to N15, T10, T11, F12 to F14, D4, R7 to R9, A6, H10, H11, P12, P13, U12, Q6, Q7 | `e2e/layouts.spec.ts` at every size in Q6, the `@devices` parts of `e2e/records.spec.ts`, `activities.spec.ts`, `dashboard.spec.ts`, `search.spec.ts` and `theme.spec.ts`, `frontend/src/lib/layout.test.ts`, `frontend/src/layout.test.ts`, `frontend/src/components/Shell.test.tsx`, `AccountMenu.test.tsx`, `DataTable.test.tsx`, `FormDialog.test.tsx`, `ConfirmDelete.test.tsx`, `RecordPicker.test.tsx`, `MoreMenu.test.tsx`, `SignIn.test.tsx`, `frontend/src/crm/Search.test.tsx`, `Timeline.test.tsx`, `forms/forms.test.tsx`, the page tests in `crm/pages/`, `board/StageStrip.test.tsx` and `charts/charts.test.tsx`, `geometry.test.ts` and `PipelineBand.test.tsx` |
| Touch: every action on a phone, dragging by touch, a swipe never moving a card, and the card's menu | P10, P11, H6, H11, N14 | `e2e/touch.spec.ts`, `e2e/pipeline.spec.ts`, `e2e/dashboard.spec.ts`, `frontend/src/crm/board/MoveMenu.test.tsx`, `Board.test.tsx`, `frontend/src/crm/deals.test.ts`, `frontend/src/crm/charts/charts.test.tsx` |
| The Wi-Fi option, and `npm run dev` refusing it | C11 | `scripts/dev.test.mjs`, then by hand from a phone |
| The menu, the theme, System following the device, and remembering the choice after a reload | N7, N8 | `e2e/theme.spec.ts`, `frontend/src/components/AccountMenu.test.tsx`, `frontend/src/lib/theme.test.ts`, `frontend/src/components/Shell.test.tsx` |
| Dark mode contrast | Q5, [Color tokens](design.md#color-tokens) | `frontend/src/tokens.test.ts`, which also pins light mode's values and checks every token has a dark value, then by eye |
| Speed at the limits | Q1 | `e2e/stress.spec.ts`, on a laptop and at phone size with the CPU slowed fourfold, and `backend/tests/test_limits.py` for the dashboard's data, the lists and the top bar's search |
| Security | Security | `e2e/security.spec.ts`, `backend/tests/test_every_route.py`, `backend/tests/test_security.py`, and a migration test in `backend/tests/test_migrations.py` that every table has row level security on |
| The settings, and the tests never reaching Supabase | C2, C10, [Settings](running.md#settings) | `scripts/setup.test.mjs`, `scripts/test-plan.test.mjs`, `backend/tests/test_db.py`, `e2e/start.spec.ts` |
| Serving the built frontend | C8 | `backend/tests/test_serving.py` |
| Running the built app as Render does | C8, C9 | By hand, against Supabase, then on Render |
| When things go wrong | N4, N6, F10, F11, D1, P4 | `e2e/failures.spec.ts`, `frontend/src/crm/forms/forms.test.tsx`, `frontend/src/crm/queries.test.tsx` |
| Layout rules, and no color named outside `styles.css` | [Layout rules](architecture.md#layout-rules), [Frontend](architecture.md#frontend) | `backend/tests/test_layout.py`, `frontend/src/layout.test.ts` |
| The inline mode script agreeing with `lib/theme.ts` | N8 | `frontend/src/theme-script.test.ts` |

**By hand:** before a change that touches what people see is called done, the agent uses what it touched in a real browser at phone size (390 by 844), tablet size (768 by 1024) and laptop size (1440 by 900), with touch turned on for the first two, the way a salesperson would, with sample data and an emptied database, using `npm run dev:local` so it never signs in to Supabase or changes the shared data. It looks at each screen it changed in both light and dark mode, compares it with the chosen mockup where the mockup shows it, and checks there are no errors in the console. Then the project owner uses it on a laptop, a real iPhone, a real Android phone and a tablet, through `npm run dev:local -- --wifi` and then the deployed app, and has the final say, including on how it looks. Firefox and Edge on a computer are checked by hand too, following decision 6. Passing tests is necessary, but it isn't enough.
