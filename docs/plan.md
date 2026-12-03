# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, for the problem in `docs/intent.md`. It follows `docs/TECH_STACK.md`. Requirement IDs such as PIPE-3 and section numbers such as 3.3 refer to the spec.

Nothing is built yet, so every file below is new except `.gitignore`, `docs/STATUS.md` and `AGENTS.md`.

**Before the build starts.** The six concerns at the top of the spec, and the question about the change on last month (`docs/STATUS.md`), are still open. This plan assumes the spec's recommendations and builds the arrows as 3.7 says. If an answer changes, the phase it touches is named in Risks.

## 1. Files that change

### Root

| File | What it holds |
|---|---|
| `package.json` | npm workspaces (`frontend`) and the scripts: `dev`, `seed`, `test`, `test:frontend`, `test:backend`, `test:e2e`, `api:types` |
| `package-lock.json` | npm's lock file |
| `pyproject.toml` | The Python project: Python 3.12 only, FastAPI, uvicorn, SQLAlchemy, Pydantic, Faker; dev group with pytest and httpx; pytest settings (`testpaths = ["backend/tests"]`, `pythonpath = ["."]`) |
| `uv.lock` | uv's lock file |
| `.python-version` | `3.12`, so uv fetches the right Python |
| `.gitignore` | Adds `data/` and `e2e/.data/` (spec 3.10) |
| `AGENTS.md` | Adds how to run the app and the tests |
| `docs/STATUS.md` | How to run Accountable, and what's done |

### Scripts (`scripts/`)

Plain Node with no dependencies, because `npm run dev` must work before `npm install` has run.

| File | What it does |
|---|---|
| `scripts/dev.mjs` | `npm run dev` (RUN-1): runs `npm install` if `node_modules` is missing or older than `package-lock.json`, runs `uv sync`, checks both ports are free, starts the backend on `127.0.0.1` only (RUN-7) and Vite on `localhost`, waits for `/api/health` and Vite, then prints "Accountable is running at http://localhost:5173". Ctrl+C stops both. |
| `scripts/seed.mjs` | `npm run seed` (RUN-5): asks the question in 3.12, accepts `--yes` and `--large`, refuses with no terminal unless `--yes`, then runs `uv run python -m backend.seed`. |
| `scripts/lib/proc.mjs` | Starting child processes the same way on every system (`shell: true` on Windows for `npm.cmd`), stopping the whole process tree (`taskkill /T` on Windows), checking a port, waiting for a URL |

### How the code is arranged

The code is grouped by module, not by layer. The MVP has one module, sales. Each later module, such as invoicing, gets its own `backend/<module>/` and `frontend/src/<module>/` folder, one line in `backend/main.py` and one in the routes. Code that every module shares lives in `backend/core/` and in `frontend/src/app/`, `ui/` and `lib/`.

Three rules keep it small:

- **One file per resource in the backend.** A resource's routes and queries sit together, such as `sales/deals.py`. The rules that need no database are in `sales/rules.py`, so they're tested on their own.
- **Frontend code lives beside the page that uses it.** A form, its hooks and its tests sit in that section's folder. Something moves to `ui/` or `lib/` only once a second section needs it.
- **No layers until they're needed.** There's no plugin registry, base service class or repository layer. They would pay off only with many modules.

### Backend (`backend/`)

| File | What it holds |
|---|---|
| `backend/__init__.py` | Marks the package |
| `backend/main.py` | `create_app()`: includes each module's routers, `GET /api/health`, the error handlers, and the test router only when `ACCOUNTABLE_TEST_MODE=1`. Creates and seeds the database when it's new (RUN-3). |
| `backend/seed.py` | The command `scripts/seed.mjs` calls, with `--large`, and `reset(engine, dataset)`: empties every table in one transaction, in foreign-key order, then fills it from each module's seed. Works while the app runs. |
| `backend/test_mode.py` | `POST /api/test/reset`, included only in test mode |
| `backend/export_openapi.py` | Writes the OpenAPI schema to `frontend/src/lib/api/openapi.json` |
| `backend/core/settings.py` | Reads `ACCOUNTABLE_DB`, `ACCOUNTABLE_TODAY`, `ACCOUNTABLE_TEST_MODE`, `ACCOUNTABLE_API_PORT` |
| `backend/core/clock.py` | `today()` and `now()`: local date, or `ACCOUNTABLE_TODAY` when set; UTC timestamps |
| `backend/core/db.py` | The shared `metadata`, the engine, `PRAGMA foreign_keys=ON` on every connection, a transaction helper, creating `data/` when missing |
| `backend/core/errors.py` | `NotFound`, `Blocked` (409 with `blockers`), `Invalid` (422 with `errors` by field), and the handlers that shape them |
| `backend/core/listing.py` | Shared `q`, `sort`, `order`, `page`, `page_size` handling: `ilike` search with `%` and `_` escaped, `lower()` for name sorts, a stable tie-break on `id`, `COUNT` for the total |
| `backend/sales/tables.py` | The five tables, constraints and indexes of 3.2, in SQLAlchemy Core, on the shared `metadata` |
| `backend/sales/rules.py` | Plain functions with no database: stages and their probabilities, `is_open`, `is_late`, follow-up bucket, the position between two neighbours, when to renumber, a deal's furthest stage, the funnel, the 12 months, website normalising |
| `backend/sales/schemas.py` | Pydantic models for every sales request and response, with the plain-words error messages of 3.5 |
| `backend/sales/organizations.py` | Routes and queries: list with counts and open value, get with contacts, deals and totals, create, update, delete-check, delete |
| `backend/sales/contacts.py` | As above, plus the CON-5 check on changing organization |
| `backend/sales/deals.py` | As above, plus `change_stage()` (3.3), the one function `PATCH` and `move` both use, and `POST /api/deals/{id}/move` |
| `backend/sales/activities.py` | Create, update, mark done or not done, delete; and `GET /api/follow-ups`, the open follow-ups in dashboard order with the three counts |
| `backend/sales/timeline.py` | Deal and contact timelines: activities and stage changes in one `union_all`, newest first, paged (CON-3, ACT-2) |
| `backend/sales/pipeline.py` | The board: open deals, closed deals from the last 30 days, totals per column and overall |
| `backend/sales/dashboard.py` | Headline figures, the 12 months, pipeline by stage, funnel, recent activity (3.4) |
| `backend/sales/search.py` | Up to five of each kind, with the total that matches. It moves to `core/` when a second module has records to find. |
| `backend/sales/seed/sample.py` | The sample data of 3.11, from a fixed seed and dated from `today()` |
| `backend/sales/seed/large.py` | The large dataset, with Faker and a fixed seed |
| `backend/tests/…` | The pytest files listed under Proof, in `core/` and `sales/` to match the code |

### Frontend (`frontend/`)

| File | What it holds |
|---|---|
| `frontend/package.json` | React, React DOM, React Router, TanStack Query, React Aria Components, dnd-kit (`core`, `sortable`, `utilities`), Recharts, React Hook Form, Zod, `@hookform/resolvers`, Tailwind CSS with `@tailwindcss/vite`, Sonner, Lucide, date-fns, openapi-fetch, Fontsource (`@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`). Dev: Vite, TypeScript, Vitest, jsdom, Testing Library, MSW, openapi-typescript. Scripts `dev`, `build`, `typecheck`, `test`. |
| `frontend/index.html` | `lang="en"`, the root element |
| `frontend/vite.config.ts` | Port from `ACCOUNTABLE_WEB_PORT` (5173), `strictPort`, host `localhost`, `/api` passed on to `127.0.0.1:${ACCOUNTABLE_API_PORT}`; Vitest settings |
| `frontend/tsconfig.json` | Strict TypeScript |
| `frontend/src/main.tsx` | Fonts, styles, QueryClient, Toaster, the router |
| `frontend/src/app/` | What every module shares around its pages: `routes.tsx` (code split by page, 3.9), `styles.css` (Tailwind, and the tokens of 3.7 as CSS variables under `@theme`: surfaces, inks, the four shades of each brand color, stage colors, radii 18/14/12, the type scale in rem, the focus ring, reduced motion), `AppShell`, `Sidebar`, `TopBar`, `MenuButton` (below 1,024 pixels), `SkipLink`, `GlobalSearch` (SRCH, Ctrl+K and ⌘K), `ServerDownBanner`, `PageHeader`, `NotFound`, and `a11y.ts` (focus to the page title after navigation, the polite announcer) |
| `frontend/src/ui/` | Styled React Aria Components, each written when a screen first needs it. Expected: `Button`, `IconButton` (32 by 32, with a tooltip), `Badge`, `Panel`, `Dialog`, `Menu`, `Select`, `ComboBox`, `NumberField`, `DateField`, `TextField`, `RadioGroup`, `Checkbox`, `Skeleton`, `EmptyState`; `table/` with `DataTable` (sortable headings), `TableToolbar` and `Pagination`; and `ChartPanel` (title, summary, "Show as table") |
| `frontend/src/lib/api/openapi.json` | The backend's schema, written by `backend/export_openapi.py` and committed |
| `frontend/src/lib/api/schema.d.ts` | Types generated from it by openapi-typescript, committed |
| `frontend/src/lib/api/client.ts` | openapi-fetch client; turns 404, 409 and 422 into typed errors; marks the server as unreachable when a request fails to connect |
| `frontend/src/lib/format.ts` | Money, short money, percentages, counts, dates, times and relative times (3.7) |
| `frontend/src/lib/useTableParams.ts` | Search, filter, sort and page kept in the address (TABLE-4) |
| `frontend/src/sales/stages.ts` | Stage and status names, order, colors and usual probabilities, matching `backend/sales/rules.py` |
| `frontend/src/sales/badges.tsx` | `StageBadge`, `StatusBadge`, `LateBadge`, `OverdueBadge` |
| `frontend/src/sales/queryKeys.ts` | The query keys, and which queries each change refreshes, so a move on the board also refreshes the dashboard and the deals |
| `frontend/src/sales/DeleteDialog.tsx` | Uses delete-check for any sales record (DEL-1 to DEL-3) |
| `frontend/src/sales/dashboard/` | `DashboardPage`, `HeadlineTiles`, `FollowUps`, `WonByMonth` (line above bars, one set of months), `StageBars`, `Funnel`, `RecentActivity`, `api.ts` |
| `frontend/src/sales/pipeline/` | `PipelinePage`, `Board`, `Column`, `DealCard`, `CardMenu`, `board.ts` (pure functions: move a card in the board's data, recompute column and board totals, work out `after_id` from a drop), `announcements.ts`, `api.ts` |
| `frontend/src/sales/deals/` | `DealsPage`, `DealPage`, `DealForm`, `LostReasonDialog`, `api.ts` |
| `frontend/src/sales/contacts/` | `ContactsPage`, `ContactPage`, `ContactForm`, `api.ts` |
| `frontend/src/sales/organizations/` | `OrganizationsPage`, `OrganizationPage`, `OrganizationForm`, `api.ts` |
| `frontend/src/sales/timeline/` | `Timeline`, `TimelineEntry`, `ActivityForm`, `api.ts`; shared by the contact and deal pages |
| `frontend/src/test/` | Vitest setup, MSW handlers and fixtures |
| `frontend/src/**/*.test.ts(x)` | The Vitest files listed under Proof, beside what they test |

### End-to-end tests (`e2e/`)

| File | What it holds |
|---|---|
| `e2e/playwright.config.ts` | Google Chrome (`channel: 'chrome'`), one worker, base URL `http://localhost:5174`; `webServer` starts the backend on port 8001 with `ACCOUNTABLE_TEST_MODE=1` and `ACCOUNTABLE_DB=e2e/.data/test.db`, and Vite on 5174 pointing at it |
| `e2e/fixtures.ts` | Resets the data before each test, fails a test on any console error or warning, blocks requests to other sites, and gives `checkA11y()` (axe with the WCAG 2.2 AA tags) |
| `e2e/helpers/drag.ts` | Drags in small pointer steps, so dnd-kit's movement threshold is always crossed and drag tests don't fail at random |
| `e2e/*.spec.ts` | The specs listed under Proof |

## 2. Order of work

Ten phases. Each ends with `npm test` passing, so each is a good place to commit. Build them in order: each one uses what the last one made.

### Phase 0: The skeleton and the one command

1. Root `package.json` with the `frontend` workspace and the scripts. `pyproject.toml`, `.python-version`, `uv sync`.
2. `.gitignore`: add `data/` and `e2e/.data/`.
3. `backend/main.py` with `GET /api/health`, returning `{status, today}`. `core/settings.py`, `core/clock.py`.
4. The Vite app with the proxy, Tailwind, the three Fontsource fonts and a placeholder page, in the folders of section 1.
5. `scripts/lib/proc.mjs` and `scripts/dev.mjs`. The backend binds to `127.0.0.1`, never `0.0.0.0` (RUN-7).
6. `npm test` wired to the three runners, each with one trivial test, and `e2e/playwright.config.ts` with a spec that opens the page.

**Done when:** on a copy with no `node_modules` and no `.venv`, `npm run dev` installs, starts both, prints the address, and the page loads in Chrome with the fonts and no outside requests. Ctrl+C leaves no process running. A port that's taken gives a plain message.

### Phase 1: Data and rules

1. `sales/tables.py`: the five tables with their checks, the composite foreign key from `deals (contact_id, organization_id)` to `contacts (id, organization_id)`, `ON DELETE CASCADE` for activities and stage changes, `RESTRICT` for the rest, and the indexes in 3.2.
2. `core/db.py`: engine, foreign keys on, `create_all` when the file is new.
3. `sales/rules.py`: every rule that needs no database (see Files). The 30-day window for Won and Lost is `today − 30 days ≤ close_date ≤ today`. Positions renumber to 1,000 apart when the gap between neighbours falls under 0.001.
4. Their unit tests.

**Done when:** `test_rules.py` and `test_tables.py` pass, including the database refusing a deal whose main contact is from another organization.

### Phase 2: Sample data and `npm run seed`

1. `sales/seed/sample.py` to the numbers in 3.11, all dated from `today()`.
2. `sales/seed/large.py` with Faker.
3. `backend/seed.py`: the reset and the command.
4. Startup in `main.py` seeds a new database, and never an existing one.
5. `scripts/seed.mjs` with the question.

**Done when:** `test_seed.py` proves every promise in 3.11, the large dataset loads in under 10 seconds, and `npm run seed` asks, then refills the tables while the app is running.

### Phase 3: The API

Build in this order, each with its tests before the next:

1. `core/errors.py`, `core/listing.py`, `sales/schemas.py`.
2. Organizations: list, get, create, update, delete-check, delete.
3. Contacts, with the status filter, the `organization_id` filter and the CON-5 check.
4. Deals, with the `all`, `open`, `late` and stage filters, and `change_stage()` used by `PATCH` and `move`.
5. `POST /api/deals/{id}/move` with `after_id` and the lost reason.
6. Activities, and the two timelines.
7. Pipeline, follow-ups, dashboard and search.
8. `backend/test_mode.py`: `POST /api/test/reset` with `{dataset: "sample" | "large" | "empty"}`, only in test mode. `empty` is for the empty-table tests.
9. `backend/export_openapi.py`, and `npm run api:types` to write `lib/api/openapi.json` and `lib/api/schema.d.ts`.

Two rules apply throughout. Month buckets use date ranges, not `strftime`, so the SQL works on PostgreSQL later. All grouping by month and the funnel's furthest stage happen in Python, over at most a few thousand rows.

**Done when:** every backend test in Proof passes, and the dashboard and board each answer in under 200 milliseconds with the large dataset.

### Phase 4: The frontend's foundations

1. Tokens in `app/styles.css`, from 3.7 and section 4. Check every pairing against the contrast table.
2. The first `ui/` components the shell needs, on React Aria Components. The rest come with the screens that first use them.
3. `lib/api/client.ts`, `lib/format.ts`, `sales/stages.ts`, `sales/badges.tsx`, `sales/queryKeys.ts`.
4. The shell: sidebar as in mockup C, top bar with search and "New deal", skip link, page titles in the tab, focus to the title after navigation, the Menu button below 1,024 pixels, the server-down banner, Sonner placed bottom right.
5. Routes, with each page a placeholder, and `NotFound`.
6. `GlobalSearch`.
7. **An early slice of the pipeline**, to prove the riskiest step before anything depends on it (see Risks). It's plain and unstyled, at `/pipeline`, and it's kept: Phase 6 builds on it.
   - `sales/pipeline/board.ts` and `board.test.ts`: moving a card within and across columns, and working out `after_id`.
   - `Board`, six `Column`s and plain `DealCard`s from `GET /api/pipeline`.
   - Each card has a name link, a drag handle and a React Aria button, as the final card will, to prove that clicks, presses and drags work together on one card.
   - dnd-kit with the mouse sensor (6-pixel threshold) and the keyboard sensor, sortable within and across columns, saving each move through `POST /api/deals/{id}/move`. The keyboard sensor gets its own coordinate getter, so the left and right arrows move a card to the next column.
   - `e2e/helpers/drag.ts`, which drags in small pointer steps so dnd-kit's threshold is crossed every time.
   - The first tests in `pipeline-mouse.spec.ts` and `pipeline-keyboard.spec.ts`: a card moved by mouse and by keyboard, across columns and within one, still in place after a reload.
   - With the large dataset loaded, a drag across the board, timed by hand.

**Done when:** the shell matches mockup C at 1,440 pixels, every route opens, search finds records from the sample data, and axe finds nothing on the shell. The pipeline slice's tests pass 10 runs in a row (`--repeat-each=10`), and dragging with the large dataset is smooth.

**If the slice fails,** stop and decide before Phase 5. The choices are: fix the approach; show 100 cards a column with "Show more" (3.9); or try another library for dragging, with the Move menu as the way to move cards meanwhile. Don't carry on to later phases with dragging unproven.

### Phase 5: Tables, record pages and forms

1. `ui/table/` (`DataTable`, `TableToolbar`, `Pagination`) and `lib/useTableParams.ts`.
2. Organizations table and page, with `OrganizationForm`.
3. Contacts table and page, with `ContactForm` and the status filter.
4. Deals table and page, with `DealForm` and the filters.
5. `DeleteDialog` for all three, blocked deletes included, and back to the table after a delete from a record's page.
6. `Timeline` and `ActivityForm` on contact and deal pages, with edit, delete and Done.

**Done when:** each table can add, search, sort, page, edit and delete; links between records work both ways; and the forms follow DEAL-3 and CON-5.

### Phase 6: The pipeline, finished

This builds on the slice from Phase 4, which already moves cards by mouse and keyboard.

1. Style the board as mockup C: tinted headings, cards on the page background, card contents as PIPE-2.
2. `sales/pipeline/board.ts`: add the column and board totals and expected revenue, with their tests.
3. Dragging's look: the drop gap, the lifted card with its shadow, the highlighted column.
4. Moves are optimistic: the board's data changes at once (PIPE-6), the request goes, and a failure puts the card back with a message. After it settles, the dashboard, deals and that deal's queries refresh.
5. A drop into Lost waits for `LostReasonDialog` before anything moves, so Cancel leaves the card in place (STAGE-5).
6. A drop into Won shows the message from 3.6, and the card is outlined on the Won tint until the next move.
7. `CardMenu`: Move to, Move up, Move down, Edit, Delete.
8. `announcements.ts` with the wording in 3.6.
9. "Add deal" in each column.

**Done when:** a card can be moved by mouse, keyboard and menu, it stays put after a reload, the totals change at once, and dragging stays smooth with the large dataset. If it doesn't, add the "Show more" after 100 cards that 3.9 allows.

### Phase 7: The dashboard

1. `HeadlineTiles`: four tiles in brand order, with the change on a white pill.
2. `FollowUps`: overdue first, Mark done, 20 at a time with "Show more".
3. `WonByMonth`: revenue line above deal bars, sharing months, "so far" on this month.
4. `StageBars` and `Funnel`, centered with connectors.
5. `RecentActivity` in two columns.
6. `ChartPanel` around each chart: name, one-sentence summary, "Show as table".
7. The arrangement from section 4: follow-ups at five-twelfths on the left, charts at seven-twelfths on the right, recent activity full width.

**Done when:** the dashboard's figures match a hand count in the tests, the headline figures and the top of the follow-ups are in view at 1,440 by 900, and a screenshot sits well beside `docs/mockups/c-scoreboard.png`.

### Phase 8: Narrow screens, accessibility and speed

1. Reflow at 320 pixels on every screen (A11Y-6): tiles two by two then one, follow-ups before charts, forms in one column, only tables and the board scrolling sideways.
2. Text spacing (1.4.12), targets (A11Y-7), focus never hidden by the top bar.
3. Loading placeholders, empty states, the server-down banner.
4. Speed with the large dataset: check every screen, search and sort against one second; fix with indexes or smaller payloads.
5. axe on every screen and dialog; fix what it finds.

**Done when:** `a11y.spec.ts`, `keyboard.spec.ts`, `screen-reader.spec.ts`, `reflow.spec.ts` and `performance.spec.ts` pass.

### Phase 9: The end-to-end suite and the hand-over

1. Finish every spec in Proof.
2. Update `docs/STATUS.md` with how to install Node and uv, run, reset and test; and `AGENTS.md` with the commands.
3. Run `npm test` from a fresh copy.
4. The hands-on check (success criterion 10) is the student's, at Stage 4.

**Done when:** `npm test` passes from a fresh copy, with no skipped tests.

## 3. Risks

Ordered by how much trouble each could cause.

| Risk | Why it matters | What we do |
|---|---|---|
| **Dragging between columns with dnd-kit** is the riskiest step. Sortable across several lists needs its own `onDragOver` logic, and keyboard moves between columns need a custom coordinate getter. | PIPE-3 and PIPE-4 are success criteria 4 and 8. | Prove it first: an unstyled slice of the board in Phase 4, with mouse and keyboard moves tested end to end and repeated 10 times to catch flaky tests, and a decision point if it fails. Use dnd-kit's multiple-containers example as the pattern. The Move menu is a second path that doesn't depend on dragging. |
| **Optimistic moves going wrong.** The board changes before the server answers, so a failed move or a refetch arriving mid-drag can show the wrong state. | PIPE-6 | Cancel the board's queries when a drag starts. Keep the old data for rollback. Refresh after the move settles, not during it. One test makes the server fail a move. |
| **`npm run dev` on Windows.** `npm` is `npm.cmd`, Ctrl+C doesn't reach child processes the same way, and paths differ. | RUN-2; criterion 1 | Only Node built-ins in `scripts/`. `shell: true` for `.cmd` files, `taskkill /T` to stop. No `&&`, `rm` or environment variables set inline in npm scripts. Nobody on the build has Windows to try it, so it's in the hands-on check list. |
| **The first run needs the internet and takes minutes.** `npm install` and `uv sync` (with Python 3.12) can fail on a slow or blocked connection. | Criterion 1 | `dev.mjs` says what it's doing at each step, and if a step fails, says which and that it needs internet once. |
| **"Today" in tests.** Seed dates, late deals, follow-up buckets and this month all depend on the date. A run across midnight or a month's end could flip a result. | DASH-8, STAGE-8 | pytest fixes `ACCOUNTABLE_TODAY`, including runs on the 1st and the 31st. The end-to-end tests use the real date, because the browser's clock can't be fixed for the server too; their assertions read the date from `/api/health`. |
| **SQL that only SQLite understands.** `strftime`, case-insensitive `LIKE` and `REAL` positions behave differently on PostgreSQL, which comes later. | 3.1 | Date ranges instead of `strftime`; `ilike` and `lower()`; one test checks no `text()` or raw SQL is used. Positions stay `REAL`, which PostgreSQL has. |
| **Contrast on colored fills.** Some brand pairings fail AA (concern 1), and it's easy to put colored text on a tile. | A11Y-4 | Only the tokens in 3.7 are used; no raw hex in components. axe runs on every screen. |
| **Recharts and accessibility.** Its keyboard layer and SVG output don't always give axe a clean pass, and tooltips may not reach screen readers. | DASH-9, A11Y-1 | Every chart also has its summary and table view, which carry the meaning. Check axe on the dashboard in Phase 7, not at the end. |
| **Speed with 20,000 activities.** Contact timelines join through deals, and the organizations table sorts by counts. | PERF-1 | The indexes in 3.2, counts in subqueries, paging in SQL. A backend timing test and a browser timing test. |
| **The API types drifting from the backend.** | 3.1 | `openapi.json` is committed, and a backend test fails when it doesn't match the running app's schema. |
| **Stage probabilities in two places.** `sales/rules.py` and `sales/stages.ts` both hold them, because the deal form needs them without asking the server. | STAGE-1, DEAL-3 | A backend test reads `stages.ts` and fails if any stage or probability differs. |
| **Mockup and spec disagreeing.** | LOOK-4 | Section 4's rule: the spec wins on targets and data; the mockup on everything it settles. |
| **An open concern answered differently.** | | Concern 1 or 3 changes `app/styles.css` and `sales/stages.ts` (Phase 4). Concern 2 changes Phase 8. Concern 4 changes CON-5 in Phase 3 and the contact form. Concern 5 changes `change_stage()`. Concern 6 changes `DealForm`. The arrows question changes `HeadlineTiles` and one dashboard field. |

**Decided against**

- **A separate test server process per test file.** The end-to-end tests run one worker against one database, reset before each test. Slower, but simple. Parallel workers are an optional step at Stage 4.
- **Generating the API types at build time.** That would need the backend running to build the frontend. They're committed instead, and a test keeps them current.
- **`concurrently` or `npm-run-all` for `npm run dev`.** They aren't installed until `npm install` runs, which is the dev script's own first job.
- **Real dates in Faker's large dataset.** It uses the same relative dates as the sample data, so the dashboard looks right with it too.
- **Migrations.** The spec leaves them for Supabase.
- **Grouping code by layer** (`routers/`, `services/`, `components/forms/`). A new module would be spread across every folder. The code is grouped by module instead.
- **A separate router and service file for each resource.** They would mirror each other, and the rules worth testing alone are already in `sales/rules.py`.
- **Plugin registries, base classes and a repository layer.** Nothing needs them with one module. Each can be added when a second module shows the need.

## 4. Proof

`npm test` runs all three groups below and fails if any test fails. Each test names the requirements it proves.

### Backend unit and API tests (pytest, `backend/tests/`)

Each test gets a fresh database in a temporary folder, and a fixed `ACCOUNTABLE_TODAY`.

| File | Proves |
|---|---|
| `conftest.py` | Fixtures: an app on a temporary database, an httpx client, small data builders, a fixed today |
| `sales/test_timestamps.py` | Every kind of record gets `created_at` and `updated_at`; a change moves `updated_at` and leaves `created_at` (REC-6) |
| `sales/test_rules.py` | Stage order and usual probabilities (STAGE-1); open and closed; `is_late` is false on the due date and true the day after (STAGE-8); follow-up buckets (ACT-5); the midpoint between neighbours and when to renumber; the 12 months, including January and month ends; a deal's furthest stage, with Lost not counting and only-Lost reaching New (3.4); funnel values and shares; website gets `https://` |
| `sales/test_tables.py` | Foreign keys are on; a deal's main contact must be from its organization; exactly one of contact and deal on an activity; `done` needs a follow-up date; activities and stage changes go with their deal or contact; organizations with contacts can't be deleted at the database level |
| `test_startup.py` | A new database is created and seeded; an existing one is left alone, with every change still in it after a new app opens the same file (RUN-3, RUN-4); `ACCOUNTABLE_DB` is honoured; `/api/test/reset` is 404 without test mode |
| `sales/test_seed.py` | 36 organizations in 8 industries, 110 contacts, 120 deals, 450 activities; 50 won with two or more each past month and one this month; 6 won and 4 lost in the last 30 days; 6 late deals; every lost reason used; 25 open follow-ups split 6, 3 and 16; every won deal's main contact is a customer; `.example` websites and 555-01xx phones; the same date gives the same data; reset works on an open database; the large dataset's counts (PERF-2) |
| `core/test_listing.py` | Search matches any part, ignoring case, and treats `%` and `_` as plain characters; every sort column in both orders; page, page size, the 100 cap and totals (TABLE-1 to TABLE-3) |
| `sales/test_organizations.py` | Create, get with contacts, deals and totals, update, delete; validation messages; contact and open deal counts and open value (ORG-1, ORG-2); delete-check and the 409 with blockers (ORG-3, DEL-3) |
| `sales/test_contacts.py` | CRUD; new contacts are leads; status and organization filters (CON-1); 409 when changing organization while a main contact, listing the deals (CON-5); delete blocked while a main contact (CON-4); deleting deletes their activities |
| `sales/test_deals.py` | CRUD; the main contact must be from the organization, with the message "Choose a main contact from …" (DEAL-3); new deals start at the stage's probability and at the top of their column; `all`, `open`, `late` and stage filters; sort by stage in stage order (DEAL-1); deleting deletes activities and stage changes (DEAL-4) |
| `sales/test_stage_change.py` | Through `PATCH` and through `move`: a stage change is recorded; probability resets; a probability set by hand is kept until the stage changes (STAGE-2); Won and Lost set today as the close date (STAGE-4); Lost without a reason is refused (STAGE-5); Won makes the main contact a customer and says so, but not when they already are (STAGE-6); reopening clears the reason and keeps the close date and the contact's status (STAGE-7); won is always 100% and lost 0% |
| `sales/test_move.py` | `after_id` none puts the card at the top; between two cards; at the bottom; within its own column adds no stage change (STAGE-3); positions survive a reload; renumbering when gaps get small keeps the order; an `after_id` from another column is refused |
| `sales/test_activities.py` | Log, edit, delete; exactly one of contact and deal; mark done and not done (ACT-4); removing the follow-up date clears `done` |
| `sales/test_timeline.py` | Deal timeline: activities and stage changes, newest first, 50 at a time (ACT-2). Contact timeline: their own activities plus their deals' activities and stage changes, each with the deal's name (CON-3); follows a deal to its new main contact |
| `sales/test_pipeline.py` | Six columns in order; Won and Lost only from the last 30 days, on both edges (PIPE-1); column and board totals and expected revenue (PIPE-6); the late flag |
| `sales/test_dashboard.py` | Each headline figure against a hand count on small known data; this and last month; a deal won today counts this month (DASH-8); the 12 months with "so far"; pipeline by stage; funnel values and shares; recent activity is the 10 newest, skipping activities in the future (DASH-7) |
| `sales/test_follow_ups.py` | Order: overdue oldest first, today, upcoming soonest first, ties by when it happened; counts; offset and limit (DASH-6) |
| `sales/test_search.py` | Organizations by name or website, contacts by name or email, deals by name; five of each with totals; the detail for each kind (SRCH-1, SRCH-2) |
| `core/test_errors.py` | 404, 409 and 422 shapes with `detail`, `blockers` and `errors` (3.5) |
| `test_portable_sql.py` | No `text()` or raw SQL strings in `backend/` (3.1, 3.10) |
| `test_traceability.py` | Every requirement ID in `docs/spec.md` appears in the traceability table in `docs/plan.md` |
| `test_openapi.py` | The committed `frontend/src/lib/api/openapi.json` matches the app's schema |
| `sales/test_stages_match_frontend.py` | Every stage and usual probability in `frontend/src/sales/stages.ts` matches `sales/rules.py` |
| `sales/test_performance.py` | With the large dataset: each list, sort, search, the dashboard, the board and a contact's timeline answer in under 200 milliseconds (PERF-1, 3.9) |

### Frontend unit tests (Vitest with Testing Library, `frontend/src/`)

`npm run test -w frontend` runs `tsc --noEmit` first, so a type error fails the tests too.

| File | Proves |
|---|---|
| `lib/format.test.ts` | $12,500; $0; short money $40K and $1.2M; 50%; 1,234; Dec 3, 2026; 3:15 PM; "Just now", "25 minutes ago", "Yesterday at 3:15 PM", then the date (3.7) |
| `sales/stages.test.ts` | Names, order, colors and probabilities match the spec |
| `sales/badges.test.tsx` | Every stage, status, Late and Overdue badge writes its word, not only a color (A11Y-5) |
| `sales/pipeline/board.test.ts` | Moving a card within a column and across columns; `after_id` for top, middle and bottom; column and board totals and expected revenue after each move (PIPE-6); undoing a move restores the board exactly |
| `lib/useTableParams.test.tsx` | Search, filter, sort and page go into the address and come back from it; a new search goes back to page 1 (TABLE-4) |
| `sales/deals/DealForm.test.tsx` | The main contact is unavailable until an organization is chosen, lists only its contacts, and clears when the organization changes; choosing a stage fills in its probability; probability is locked for Won and Lost; the lost reason appears only for Lost and is required; the close date's label and default follow the stage; the no-contacts notice links to the organization (DEAL-3) |
| `sales/contacts/ContactForm.test.tsx` | Lead by default; required fields say so; the server's CON-5 message appears in the form |
| `sales/DeleteDialog.test.tsx` | The consequences line ("Its 4 activities will be deleted too."), "can't be undone", and a blocked delete listing linked records (DEL-1 to DEL-3) |
| `ui/table/DataTable.test.tsx` | Clicking a heading sorts, clicking again reverses, and `aria-sort` follows (TABLE-2); the empty state offers to clear the search (TABLE-6) |
| `app/GlobalSearch.test.tsx` | Ctrl+K focuses the search; results grouped with details; arrow keys and Enter; "Show all 23 contacts"; the no-matches line (SRCH) |
| `sales/pipeline/announcements.test.ts` | The picked up, over and dropped wording in 3.6 |
| `sales/dashboard/FollowUps.test.tsx` | Overdue badge in words, Mark done removes the row, "Show more" loads the next 20 |
| `ui/ChartPanel.test.tsx` | Each chart has a name and a summary, and "Show as table" shows the figures (DASH-9) |

### End-to-end tests (Playwright Test, `e2e/`)

They start their own backend and frontend on ports 8001 and 5174, with their own database, and reset the data before each test. Any console error fails a test, and requests to other sites are blocked.

| File | Proves |
|---|---|
| `smoke.spec.ts` | The app opens on the dashboard with sample data on every screen; each page has its title and the tab title (criterion 1, RUN-8); no visible text on any screen or dialog has an exclamation mark (LOOK-5) |
| `local-only.spec.ts` | The backend and frontend answer on `127.0.0.1` and refuse connections on the computer's network address (RUN-7) |
| `fonts-offline.spec.ts` | With every request to another site blocked, the three brand fonts load and are used (LOOK-2, RUN-6) |
| `organizations.spec.ts` | Add, search, sort, edit, delete; deleting from a record's page goes back to its table, in this spec and the two below (DEL-4); blocked delete lists contacts and deals; add a contact and a deal from the organization's page, already linked (criteria 2, 3) |
| `contacts.spec.ts` | The same, plus the status filter; a contact's page shows the organization, deals and timeline, with the email as a `mailto:` link and the phone as a `tel:` link (CON-2); New deal from the page is linked; changing organization while a main contact is refused (criteria 2, 3) |
| `deals.spec.ts` | The same, plus the stage, open and late filters; late deals show the badge; the main contact must be from the organization; a deal's page shows its organization, main contact, stage, value, probability, expected revenue and close date, with "Closed on" and the lost reason for a lost deal (DEAL-2) (criteria 2, 3) |
| `persistence.spec.ts` | Each kind of change is still there after a reload (RUN-4). Keeping data across a restart is proven in `test_startup.py`, which reopens the same database file. |
| `pipeline-board.spec.ts` | Each card shows its name as a link, its organization, value and close date, and the Late badge when late (PIPE-2, STAGE-8); each heading shows the count, total, and expected revenue or "Last 30 days"; an empty column says "No deals"; Won and Lost hold only the last 30 days (PIPE-1) |
| `pipeline-mouse.spec.ts` | Drag to another column changes stage and probability, and the deals table shows both; drop higher and lower in its own column; the order survives a reload; totals change before the server answers (with the response delayed); a failed move goes back with a message (criterion 4) |
| `pipeline-keyboard.spec.ts` | Pick up with Space, move with arrows across columns, drop, and cancel with Escape; the announcements are spoken in the live region (PIPE-4, criterion 8) |
| `pipeline-menu.spec.ts` | Move to, Move up and Move down from the card's menu (PIPE-5) |
| `pipeline-won-lost.spec.ts` | Won sets today's date, shows the message and makes the contact a customer; Lost asks for the reason and Cancel leaves the card where it was; Add deal in a column starts at that stage, at the top (criterion 4) |
| `timeline.spec.ts` | Log a note, call and email with a follow-up; it shows newest first on the deal and on its main contact; stage changes appear; edit an activity; delete one, which asks first, and Cancel keeps it (ACT-3); mark done in the timeline and undo it (criterion 5) |
| `dashboard.spec.ts` | Headline figures match the API; a deal moved to Won raises this month's figures; a new follow-up appears in the right place; Mark done removes it; recent activity shows the stage change; each chart's table view (criteria 5, 6) |
| `search.spec.ts` | The top-bar search on every screen finds each kind of record and opens it; "Show all" opens the table with the search filled in (SRCH) |
| `a11y.spec.ts` | axe with WCAG 2.2 AA tags on every screen and every dialog, menu and popup, with no problems (A11Y-1, criterion 8) |
| `keyboard.spec.ts` | Add, edit and delete a record, log an activity and mark a follow-up done, all with the keyboard alone; focus is visible and goes to the page title after navigation (A11Y-2); tabbing through every screen, at 1,440 pixels and at 320, the top bar never covers the focused element (A11Y-7) |
| `screen-reader.spec.ts` | Every screen has the banner, navigation and main landmarks and one top-level heading; every control has a name; saves, deletes, moves and errors appear in the polite live region; a search or filter announces the number of results (A11Y-3); stages, statuses, Late and Overdue are written in words (A11Y-5) |
| `reflow.spec.ts` | At 320 by 640, no screen scrolls sideways except inside the tables and the board; the Menu button opens the navigation (A11Y-6) |
| `layout.spec.ts` | At 1,440 by 900, the headline figures and the top of the follow-ups are in view without scrolling (3.6) |
| `performance.spec.ts` | With the large dataset loaded through the reset request: every screen loads, and every search and sort responds, within one second (PERF-1, criterion 9) |

### Checks beyond the tests

- **The look.** At Stage 4, screenshots of the app beside `docs/mockups/c-scoreboard.png`, fixing what differs (LOOK-4).
- **`npm run seed`** by hand: "yes" resets, anything else doesn't, and it refuses with no terminal unless `--yes`.
- **Windows and Linux.** `npm run dev`, `npm run seed` and `npm test` on each, when a machine is available (RUN-2).
- **The hands-on check** (criterion 10): every section and action in Chrome, each screen by eye, no console errors, and a pass with VoiceOver or NVDA.

### Traceability

Every requirement in the spec, the phase that builds it and the tests that prove it. `test_traceability.py` fails if an ID in the spec is missing from this table, so a requirement added to the spec later can't be forgotten here. Backend test files are under `backend/tests/`, frontend ones under `frontend/src/`, and specs under `e2e/`.

| ID | Requirement | Phase | Proof |
|---|---|---|---|
| RUN-1 | `npm run dev` is the one command | 0 | Phase 0 "Done when"; `smoke.spec.ts` |
| RUN-2 | Works on Mac, Linux and Windows | 0 | Checks beyond the tests: Windows and Linux |
| RUN-3 | A new database is created and seeded | 2 | `test_startup.py` |
| RUN-4 | Every change is kept | 3, 5 | `test_startup.py`, `persistence.spec.ts` |
| RUN-5 | `npm run seed` asks first | 2 | `sales/test_seed.py`; checks beyond the tests: `npm run seed` |
| RUN-6 | No internet after the first run | 0 | `fonts-offline.spec.ts`; requests to other sites blocked in every spec |
| RUN-7 | Listens only on this computer | 0 | `local-only.spec.ts` |
| RUN-8 | Chrome, no console errors | 0, 9 | `smoke.spec.ts`; console check in every spec |
| REC-1 | Organization fields | 1, 3, 5 | `sales/test_tables.py`, `sales/test_organizations.py` |
| REC-2 | Contact fields | 1, 3, 5 | `sales/test_tables.py`, `sales/test_contacts.py` |
| REC-3 | Deal fields | 1, 3, 5 | `sales/test_tables.py`, `sales/test_deals.py` |
| REC-4 | Activity fields | 1, 3, 5 | `sales/test_tables.py`, `sales/test_activities.py` |
| REC-5 | Stage change record | 1, 3 | `sales/test_stage_change.py`, `sales/test_tables.py` |
| REC-6 | Created and updated times | 1, 3 | `sales/test_timestamps.py` |
| STAGE-1 | Stages and usual probabilities | 1 | `sales/test_rules.py`, `sales/test_stages_match_frontend.py`, `sales/stages.test.ts` |
| STAGE-2 | Probability follows the stage | 3, 5 | `sales/test_stage_change.py`, `sales/deals/DealForm.test.tsx` |
| STAGE-3 | Stage change entry | 3 | `sales/test_move.py`, `timeline.spec.ts` |
| STAGE-4 | Won or Lost sets today | 3 | `sales/test_stage_change.py`, `pipeline-won-lost.spec.ts` |
| STAGE-5 | Lost asks why; Cancel leaves it | 3, 6 | `sales/test_stage_change.py`, `pipeline-won-lost.spec.ts` |
| STAGE-6 | Won makes the contact a customer | 3, 6 | `sales/test_stage_change.py`, `pipeline-won-lost.spec.ts` |
| STAGE-7 | Reopening a closed deal | 3 | `sales/test_stage_change.py` |
| STAGE-8 | Late deals and the Late badge | 1, 5, 6 | `sales/test_rules.py`, `deals.spec.ts`, `pipeline-board.spec.ts` |
| DASH-1 | Four headline figures | 3, 7 | `sales/test_dashboard.py`, `dashboard.spec.ts` |
| DASH-2 | Revenue won line chart | 3, 7 | `sales/test_dashboard.py`, `dashboard.spec.ts` |
| DASH-3 | Deals won bar chart | 3, 7 | `sales/test_dashboard.py`, `dashboard.spec.ts` |
| DASH-4 | Open pipeline by stage | 3, 7 | `sales/test_dashboard.py`, `dashboard.spec.ts` |
| DASH-5 | Sales funnel | 1, 3, 7 | `sales/test_rules.py`, `sales/test_dashboard.py` |
| DASH-6 | Follow-ups | 3, 7 | `sales/test_follow_ups.py`, `sales/dashboard/FollowUps.test.tsx`, `dashboard.spec.ts` |
| DASH-7 | Recent activity | 3, 7 | `sales/test_dashboard.py`, `dashboard.spec.ts` |
| DASH-8 | Figures match the data | 3, 7 | `sales/test_dashboard.py`, `dashboard.spec.ts` |
| DASH-9 | Table view and summary | 7 | `ui/ChartPanel.test.tsx`, `dashboard.spec.ts` |
| ORG-1 | Organizations table | 3, 5 | `sales/test_organizations.py`, `organizations.spec.ts` |
| ORG-2 | Organization page | 3, 5 | `sales/test_organizations.py`, `organizations.spec.ts` |
| ORG-3 | Delete blocked by contacts or deals | 3, 5 | `sales/test_organizations.py`, `organizations.spec.ts` |
| CON-1 | Contacts table and status filter | 3, 5 | `sales/test_contacts.py`, `contacts.spec.ts` |
| CON-2 | Contact page, email and phone links | 5 | `contacts.spec.ts` |
| CON-3 | Contact timeline | 3, 5 | `sales/test_timeline.py`, `timeline.spec.ts` |
| CON-4 | Contact delete rules | 3, 5 | `sales/test_contacts.py`, `contacts.spec.ts` |
| CON-5 | Organization change blocked | 3, 5 | `sales/test_contacts.py`, `sales/contacts/ContactForm.test.tsx`, `contacts.spec.ts` |
| DEAL-1 | Deals table and filters | 3, 5 | `sales/test_deals.py`, `deals.spec.ts` |
| DEAL-2 | Deal page details | 5 | `deals.spec.ts` |
| DEAL-3 | Deal form rules | 3, 5 | `sales/deals/DealForm.test.tsx`, `sales/test_deals.py`, `deals.spec.ts` |
| DEAL-4 | Delete removes its history | 3 | `sales/test_deals.py` |
| PIPE-1 | Board; Won and Lost for 30 days | 3, 6 | `sales/test_pipeline.py`, `pipeline-board.spec.ts` |
| PIPE-2 | What a card shows; order kept | 6 | `pipeline-board.spec.ts`, `pipeline-mouse.spec.ts` |
| PIPE-3 | Drag to change stage | 4, 6 | `pipeline-mouse.spec.ts` |
| PIPE-4 | Keyboard moves, announced | 4, 6 | `sales/pipeline/announcements.test.ts`, `pipeline-keyboard.spec.ts` |
| PIPE-5 | Move menu | 6 | `pipeline-menu.spec.ts` |
| PIPE-6 | Totals change at once | 4, 6 | `sales/pipeline/board.test.ts`, `pipeline-mouse.spec.ts` |
| PIPE-7 | Add deal in a column | 6 | `pipeline-won-lost.spec.ts` |
| TABLE-1 | Search | 3, 5 | `core/test_listing.py`, table specs |
| TABLE-2 | Sort | 3, 5 | `core/test_listing.py`, `ui/table/DataTable.test.tsx` |
| TABLE-3 | 50 rows a page, with a count | 3, 5 | `core/test_listing.py`, table specs |
| TABLE-4 | State kept in the address | 5 | `lib/useTableParams.test.tsx` |
| TABLE-5 | Add, edit and delete on rows | 5 | `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| TABLE-6 | Empty table | 5 | `ui/table/DataTable.test.tsx` |
| SRCH-1 | Search on every screen | 3, 4 | `sales/test_search.py`, `search.spec.ts` |
| SRCH-2 | Grouped results, Show all | 3, 4 | `sales/test_search.py`, `app/GlobalSearch.test.tsx`, `search.spec.ts` |
| SRCH-3 | Ctrl+K or ⌘K | 4 | `app/GlobalSearch.test.tsx` |
| ACT-1 | Activity form on the timeline | 5 | `timeline.spec.ts` |
| ACT-2 | Newest first, 50 at a time | 3, 5 | `sales/test_timeline.py`, `timeline.spec.ts` |
| ACT-3 | Edit and delete; delete asks first | 5 | `timeline.spec.ts` |
| ACT-4 | Done and not done | 3, 5, 7 | `sales/test_activities.py`, `timeline.spec.ts`, `dashboard.spec.ts` |
| ACT-5 | Overdue, due today, upcoming | 1 | `sales/test_rules.py`, `sales/test_follow_ups.py` |
| DEL-1 | Delete asks and says what happens | 3, 5 | `sales/DeleteDialog.test.tsx` |
| DEL-2 | "Can't be undone" | 5 | `sales/DeleteDialog.test.tsx` |
| DEL-3 | Blocked delete lists the records | 3, 5 | `sales/DeleteDialog.test.tsx`, `sales/test_organizations.py` |
| DEL-4 | Back to the table after a delete | 5 | `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| A11Y-1 | axe finds nothing | 4–8 | `a11y.spec.ts` |
| A11Y-2 | Keyboard alone, focus visible | 4–8 | `keyboard.spec.ts` |
| A11Y-3 | Screen readers, spoken updates | 4, 6 | `screen-reader.spec.ts`; checks beyond the tests: the hands-on check |
| A11Y-4 | Contrast | 4 | `a11y.spec.ts` |
| A11Y-5 | Color never the only signal | 4 | `sales/badges.test.tsx`, `screen-reader.spec.ts` |
| A11Y-6 | Reflow at 320 pixels | 8 | `reflow.spec.ts` |
| A11Y-7 | Target size; focus not hidden | 4, 8 | `a11y.spec.ts` (target size), `keyboard.spec.ts` (focus not hidden) |
| PERF-1 | Within a second | 3, 8 | `sales/test_performance.py`, `performance.spec.ts` |
| PERF-2 | Large dataset on demand | 2 | `sales/test_seed.py` |
| LOOK-1 | Follows the brand | 4 | Checks beyond the tests: the look |
| LOOK-2 | Fonts bundled | 0, 4 | `fonts-offline.spec.ts` |
| LOOK-3 | Light mode, laptop, still works narrow | 4, 8 | `reflow.spec.ts`; checks beyond the tests: the look |
| LOOK-4 | Sharp; matches mockup C | 4, 6, 7 | `layout.spec.ts`; checks beyond the tests: the look |
| LOOK-5 | The brand's tone | 4–7 | `smoke.spec.ts` (no exclamation marks), `lib/format.test.ts` (money with $) |
