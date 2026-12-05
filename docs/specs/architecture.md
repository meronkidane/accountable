# Architecture

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

Deployed, on Render:

```
Browser  ---- sign-in ---->  Supabase Auth
  |
  | the app and /api, with the sign-in token
  v
FastAPI on Render (one web service, its onrender.com address)
  serves frontend/dist and /api, checks the token on every /api request
  |
SQLAlchemy Core + Alembic
  |
Postgres on Supabase
```

Working locally with `npm run dev`:

```
Browser                       http://localhost:5173
  React app  ---- /api ---->  Vite dev server (proxies /api)
     |                              |
     +---- sign-in ---->      FastAPI on 127.0.0.1:8765
          Supabase Auth             |
                              SQLAlchemy Core + Alembic
                                    |
                              the database in DATABASE_URL
```

`npm run dev:local` and the tests swap Supabase Auth for a stand-in on the local machine, and Postgres for a local SQLite file.

The browser reaches the app and the API at one address, so the backend needs no cross-origin setup. Its only other address is Supabase Auth, for signing in and renewing the sign-in.

```
package.json, package-lock.json   root scripts, npm workspace for frontend/
pyproject.toml, uv.lock           backend/accountable/ as an installable package
playwright.config.ts
render.yaml                       the Render web service, its build and start commands, and its settings without their values
.env.example                      the settings, with no values
eslint.config.js, .prettierrc.json, .prettierignore, .gitleaks.toml   the static checks' settings
.github/workflows/ci.yml          gitleaks, then npm run check:quick, on every push
shared/                           expected-revenue-cases.json and website-cases.json, read by both unit test suites
scripts/
  setup.mjs                       shared setup, used by the scripts below that start things, Node built-ins only
  dev.mjs                         npm run dev and npm run dev:local
  auth-stand-in.mjs               a local stand-in for Supabase Auth, for the tests and npm run dev:local, Node built-ins only
  test.mjs                        npm test, and its --quick form without the browser tests
  check.mjs                       npm run check and npm run check:quick
  data.mjs                        npm run seed and npm run empty
  test-plan.mjs                   how npm test shares out the machine, and where each worker's servers are
  test-servers.mjs                starts one backend and one Vite server for each Playwright worker
  test-report.mjs                 turns what each test runner wrote into the summary that ends npm test
  setup.test.mjs, test-plan.test.mjs, test-report.test.mjs
backend/accountable/
  main.py                         app, trusted hosts, JSON-only check, startup, routers, serving the built frontend
  db.py                           engine for SQLite or Postgres, metadata, foreign keys, write lock, migrations on start
  auth.py                         checking the sign-in token, the current person, the users table
  cli.py                          seed and empty commands, refusing any database but a local SQLite file
  migrations/                     Alembic, with batch mode on
  crm/
    tables.py                     SQLAlchemy Core tables
    schemas.py                    Pydantic request and reply models
    rules.py                      stage-change rules, usual probabilities, expected revenue
    timeline.py                   merged timelines and last-activity queries
    sample_data.py                sample records, dated from a given day
    routers/                      meta, organizations, contacts, deals, activities, dashboard, search
backend/tests/
frontend/index.html               the small inline script that applies the remembered mode, and the link to styles.css, both before the first paint
frontend/src/
  main.tsx, App.tsx, styles.css   styles.css holds both modes' color tokens, and index.html links it rather than main.tsx
  lib/                            fetch client with the sign-in token, sign-in, money and date formatting, theme.ts for reading and applying the theme
  components/                     Shell, SignIn, AccountMenu, DataTable, RecordPicker, ConfirmDelete, LoadFailed, Chip and others
  crm/
    queries.ts, deals.ts, Timeline.tsx, Search.tsx
    forms/                        organization, contact, deal and activity forms
    board/                        Board, Column, DealCard
    charts/                       RevenueChart, DealsWonChart, SalesFunnel, PipelineBand
    pages/                        one file per screen
e2e/
data/                             created when a local database is used, the *.db file is git-ignored
```

## Layout rules

Accountable will grow from a sales CRM into a Business OS, so the layout leaves room for the next business area and adds nothing else.

- **`crm/` holds everything specific to the sales CRM, on both sides.** A later business area gets a folder beside it with its own tables, routers and pages.
- **The top level holds only what every area needs.** Signing in and the `users` table are in `auth.py` and `components/`, because every later area needs them. `crm/` can import `db.py` and `auth.py`, but neither imports `crm/`, so `main.py` passes it the function that fills a new database. Only `main.py`, `cli.py` and the migrations name `crm/`.
- **One database setup.** All tables share one `metadata` and one migration history, and code specific to SQLite or Postgres stays in `db.py`.
- **A router file holds its routes and their queries.** The dashboard's figures and funnel live in its router. A module outside `routers/` exists only because several files use it.
- **`components/` and `lib/` hold only what any area could use.** Anything that knows about deals or contacts goes in `crm/`, the top bar's search included. The shell takes it as a slot, so `components/Shell.tsx` still imports nothing from `crm/`.
- **No extra layers.** No service or repository classes, base classes, generic routers that build routes for each record, or a folder per record type. Split a file when it's become hard to work in, not before.
- **Tests stay flat for now.** Nothing imports them, so moving them later costs nothing.

## Libraries

Versions were checked on 2026-10-31. All of them accept React 19.3, and Tailwind's Vite plugin and Vitest both accept Vite 8. Several are recent major versions, so check their current docs when building rather than relying on memory, especially TanStack Table 9, React Router 8, Vite 8, Vitest 5 and Zod 4.

| Job | Library |
|---|---|
| UI, build | React 19, Vite 8 |
| Pages | React Router 8 |
| Server data | TanStack Query 5 |
| Tables | TanStack Table 9 |
| Charts | Recharts 3 |
| Drag and drop | `@dnd-kit/core` 6 |
| Dialogs | Radix UI |
| Searchable pickers | `cmdk` with Radix Popover, because Radix has no combobox |
| Styling | Tailwind CSS 4, with the brand as theme tokens |
| Forms | React Hook Form 7, Zod 4, `@hookform/resolvers` to connect them |
| Dates | date-fns |
| Messages | Sonner 2 |
| Icons | The chosen design's own icons in `components/Icon.tsx`, and lucide-react for any it doesn't show |
| Fonts | `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono` (OFL-1.1, the font files ship in the packages) |
| Running both servers | concurrently |
| Backend | FastAPI, Uvicorn, SQLAlchemy Core, Alembic, Pydantic |
| Postgres, checking sign-in tokens, and signing in from the browser | Chosen in the plan, which makes the case for each new package |
| Frontend tools | `typescript`, `@vitejs/plugin-react`, `@tailwindcss/vite` |
| Test tools | Vitest, `@vitest/coverage-v8`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `jsdom`, `pytest`, `pytest-cov`, `httpx`, `@playwright/test` |
| Code checks | Prettier, ESLint with `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`, ruff, ty, gitleaks |

ESLint's TypeScript parser needs TypeScript's JavaScript API, which TypeScript 7 doesn't have yet. So the root has TypeScript 6.0 for ESLint, and the frontend's type check uses the frontend's own TypeScript 7.

Alembic is here because people will have real data in the database from day one, and later features will change the tables. Without migrations, the only way to pick up a new column would be a reset that wipes that data. Migrations run by themselves when the backend starts, on Render and on anyone's `npm run dev`, which use the same database.

## Frontend

- **Data:** TanStack Query holds all server data, and it refetches when the window regains focus, which is how changes made by others show up. After any write, invalidate everything. With a small team and this little data, that's simple and hard to get wrong. Signing out clears it all.
- **Today:** the page can stay open for days, so anything on screen that depends on the date uses `useToday`, which checks the clock every minute and whenever the window is used again. The dashboard reads its figures again when the day changes.
- **Light and dark mode:** every color is a token in `styles.css`, defined once for light mode and once for dark mode, and nothing else names a color. Dark mode is a class on the `<html>` element, set by an inline script in `index.html` before the first paint, from the theme in local storage, or from the device's setting when the theme is System or nothing is stored. The menu changes it, and while the theme is System a listener on the device's setting changes it too. `index.html` links `styles.css` itself, because a stylesheet imported from JavaScript would arrive after the first paint. The theme stays a plain `@theme`, never `@theme inline`, so utilities read the tokens at runtime, and Tailwind's own palette is cleared so the tokens are the only colors. Tailwind copies a shadow's value into its utility, so each shadow's color is a token of its own. Charts, Radix dialogs and Sonner messages take their colors from the same tokens. Light messages keep Sonner's own look, and dark ones are mapped to the tokens. The mode lives in the class and in the menu's own state, so a switch re-renders nothing else. No package is added for it.
- **Instant updates:** only the pipeline move and the follow-up tick update the screen before the server replies, and both roll back on failure.
