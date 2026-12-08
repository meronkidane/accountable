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

With `npm run dev:local -- --wifi`, a phone on the same Wi-Fi reaches Vite at the computer's network address, and Vite passes everything on:

```
Phone or tablet               http://192.168.1.20:5173
  React app  ---- /api, /auth/v1 ---->  Vite dev server, on the computer's network addresses
                                          |                       |
                                  FastAPI on 127.0.0.1:8765   the stand-in on 127.0.0.1:8766
                                          |
                                  data/accountable.db
```

The browser reaches the app and the API at one address, on every device, so the backend needs no cross-origin setup. Its only other address is Supabase Auth, for signing in and renewing the sign-in.

```
package.json, package-lock.json   root scripts, npm workspace for frontend/
pyproject.toml, uv.lock           backend/accountable/ as an installable package
playwright.config.ts
render.yaml                       the Render web service, its build and start commands, and its settings without their values
.env.example                      the settings, with no values and where each comes from
eslint.config.js, .prettierrc.json, .prettierignore, .gitleaks.toml   the static checks' settings
.github/workflows/ci.yml          gitleaks, then npm run check:quick, on every push
shared/                           expected-revenue-cases.json and website-cases.json, read by both unit test suites
scripts/
  setup.mjs                       shared setup and reading .env, used by the scripts below that start things, Node built-ins only
  setup.d.mts                     types for the parts of setup.mjs that vite.config.ts imports
  dev.mjs                         npm run dev and npm run dev:local, with its --wifi option
  start.mjs                       npm start, the built app served by FastAPI, as Render runs it
  auth-stand-in.mjs               a local stand-in for Supabase Auth, for the tests and npm run dev:local, Node built-ins only
  test.mjs                        npm test, and its --quick form without the browser tests
  check.mjs                       npm run check and npm run check:quick
  data.mjs                        npm run seed and npm run empty
  test-plan.mjs                   how npm test shares out the machine, and where each worker's servers are
  test-servers.mjs                starts one backend and one Vite server for each Playwright worker
  test-report.mjs                 turns what each test runner wrote into the summary that ends npm test
  setup.test.mjs, test-plan.test.mjs, test-report.test.mjs, auth-stand-in.test.mjs, dev.test.mjs
backend/accountable/
  main.py                         app, trusted hosts, the sign-in check, JSON-only check, startup, routers, a 404 for unknown /api addresses, serving the built frontend
  db.py                           engine for SQLite or Postgres, metadata, BigId, foreign keys, write lock, row level security, migrations on start
  auth.py                         checking the sign-in token, the current person, the users table and the names joined from it
  cli.py                          seed and empty commands, refusing any database but a local SQLite file
  migrations/                     Alembic, with batch mode on: 0001_first_tables, 0002_ids_are_never_reused, 0003_people
  crm/
    tables.py                     SQLAlchemy Core tables
    schemas.py                    Pydantic request and reply models
    rules.py                      stage-change rules, usual probabilities, expected revenue
    timeline.py                   merged timelines and last-activity queries
    sample_data.py                sample records, dated from a given day
    routers/                      meta, organizations, contacts, deals, activities, dashboard, search
backend/tests/
frontend/index.html               the viewport settings, the small inline script that applies the remembered mode, and the link to styles.css, both before the first paint
frontend/src/
  main.tsx, App.tsx, styles.css   main.tsx starts the theme and mounts the app, App.tsx holds the sign-in gate and the pages, styles.css holds both modes' color tokens, and index.html links it rather than main.tsx
  lib/                            api.ts, the fetch client with the sign-in token; auth.ts, signing in; people.ts, shown names and initials; money and date formatting; theme.ts for reading and applying the theme; layout.ts, the three layouts and touch
  components/                     Shell with both bars, SignIn, AccountMenu, DataTable with its compact list and Sort menu, FormDialog, RecordPicker, ConfirmDelete, MoreMenu, LoadFailed, Chip and others
  crm/
    queries.ts, deals.ts, Timeline.tsx, Search.tsx
    forms/                        organization, contact, deal and activity forms
    board/                        Board, Column, DealCard, StageStrip, MoveMenu
    charts/                       RevenueChart, DealsWonChart, SalesFunnel, PipelineBand, and geometry.ts, the sizes, labels and tooltips they share
    pages/                        one file per screen
e2e/                              including layouts.spec.ts and touch.spec.ts, which also run at phone and tablet size and in WebKit
data/                             created when a local database is used, the *.db file is git-ignored
```

## Layout rules

Accountable will grow from a sales CRM into a Business OS, so the layout leaves room for the next business area and adds nothing else.

- **`crm/` holds everything specific to the sales CRM, on both sides.** A later business area gets a folder beside it with its own tables, routers and pages.
- **The top level holds only what every area needs.** Signing in and the `users` table are in `auth.py`, `lib/auth.ts` and `components/`, because every later area needs them. `crm/` can import `db.py` and `auth.py`, but neither imports `crm/`, so `main.py` passes it the function that fills a new database. Only `main.py`, `cli.py` and the migrations name `crm/`.
- **One database setup.** All tables share one `metadata` and one migration history, and code specific to SQLite or Postgres stays in `db.py`.
- **A router file holds its routes and their queries.** The dashboard's figures and funnel live in its router. A module outside `routers/` exists only because several files use it.
- **`components/` and `lib/` hold only what any area could use.** Anything that knows about deals or contacts goes in `crm/`, the top bar's search included. The shell takes it as a slot, so `components/Shell.tsx` still imports nothing from `crm/`.
- **No extra layers.** No service or repository classes, base classes, generic routers that build routes for each record, or a folder per record type. Split a file when it's become hard to work in, not before.
- **Tests stay flat for now.** Nothing imports them, so moving them later costs nothing.

## Libraries

Versions were checked on 2026-10-31. All of them accept React 19.3, and Tailwind's Vite plugin and Vitest both accept Vite 8. Several are recent major versions, so check their current docs when building rather than relying on memory, especially TanStack Table 9, React Router 8, Vite 8, Vitest 5 and Zod 4. `@supabase/auth-js` 2, `PyJWT` 2 and `psycopg` 3 were added in December 2026, by the change that brought signing in.

| Job | Library |
|---|---|
| UI, build | React 19, Vite 8 |
| Pages | React Router 8 |
| Server data | TanStack Query 5 |
| Tables | TanStack Table 9 |
| Charts | Recharts 3 |
| Drag and drop | `@dnd-kit/core` 6, its mouse, touch and keyboard sensors |
| Dialogs, the menu, each card's move menu | Radix UI, its dropdown menu for both menus |
| Searchable pickers, the top bar's search | `cmdk` with Radix Popover, because Radix has no combobox |
| Styling | Tailwind CSS 4, with the brand as theme tokens |
| Forms | React Hook Form 7, Zod 4, `@hookform/resolvers` to connect them |
| Dates | date-fns |
| Messages | Sonner 2 |
| Icons | The chosen design's own icons in `components/Icon.tsx`, and lucide-react for any it doesn't show |
| Fonts | `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono` (OFL-1.1, the font files ship in the packages) |
| Running both servers | concurrently |
| Backend | FastAPI, Uvicorn, SQLAlchemy Core, Alembic, Pydantic |
| Reaching Postgres | `psycopg[binary]` 3, whose wheel brings its own libpq, so Render's build installs nothing on the machine |
| Checking sign-in tokens | `PyJWT[crypto]`, whose `PyJWKClient` fetches and keeps Supabase's signing keys |
| Signing in from the browser | `@supabase/auth-js`, Supabase's own sign-in client without the database, storage and realtime clients the browser must never use |
| Frontend tools | `typescript`, `@vitejs/plugin-react`, `@tailwindcss/vite` |
| Test tools | Vitest, `@vitest/coverage-v8`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `jsdom`, `pytest`, `pytest-cov`, `httpx`, `@playwright/test` with Chrome and Playwright's WebKit |
| Code checks | Prettier, ESLint with `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`, ruff, ty, gitleaks |

ESLint's TypeScript parser needs TypeScript's JavaScript API, which TypeScript 7 doesn't have yet. So the root has TypeScript 6.0 for ESLint, and the frontend's type check uses the frontend's own TypeScript 7.

Alembic is here because people will have real data in the database from day one, and later features will change the tables. Without migrations, the only way to pick up a new column would be a reset that wipes that data. Migrations run by themselves when the backend starts, on Render and on anyone's `npm run dev`, which use the same database.

## Frontend

- **Data:** TanStack Query holds all server data, and it refetches when the window regains focus, which is how changes made by others show up. After any write, invalidate everything. With a small team and this little data, that's simple and hard to get wrong. The session ending, by signing out or by a renewal Supabase refused, clears it all.
- **Today:** the page can stay open for days, so anything on screen that depends on the date uses `useToday`, which checks the clock every minute and whenever the window is used again. The dashboard reads its figures again when the day changes.
- **Light and dark mode:** every color is a token in `styles.css`, defined once for light mode and once for dark mode, and nothing else names a color. Dark mode is a class on the `<html>` element, set by an inline script in `index.html` before the first paint, from the theme in local storage, or from the device's setting when the theme is System or nothing is stored. The menu changes it, and while the theme is System a listener on the device's setting changes it too. `main.tsx` starts that listener before the app mounts, so it works on the sign-in screen as well. `index.html` links `styles.css` itself, because a stylesheet imported from JavaScript would arrive after the first paint. The theme stays a plain `@theme`, never `@theme inline`, so utilities read the tokens at runtime, and Tailwind's own palette is cleared so the tokens are the only colors. Tailwind copies a shadow's value into its utility, so each shadow's color is a token of its own. Charts, Radix dialogs and Sonner messages take their colors from the same tokens. Light messages keep Sonner's own look, and dark ones are mapped to the tokens. The mode lives in the class and in the menu's own state, so a switch re-renders nothing else. No package is added for it.
- **Instant updates:** only the pipeline move, by dragging or from a card's menu, and the follow-up tick update the screen before the server replies, and both roll back on failure.
- **Layouts:** the three layouts are Tailwind's `md` and `lg` breakpoints, at 48rem and 64rem, which are Tailwind 4's own values and 768px and 1024px at the browser's usual text size, so a larger text setting moves to a narrower layout sooner. `styles.css` names them once, with `xl` at 80rem (1280px), which is not a layout but where the wide top bar has room for every section's name and the 240px search box, and the dashboard for its 396px right column and the pipeline band beside the figures. A `narrow-phone:` variant, under 22.5rem (360px), shortens Organizations to Orgs in the bottom bar. Nothing else names a width. Styles are written for the compact layout first, with `md:` and `lg:` adding the medium and wide ones. `lib/layout.ts` gives the same answer to code, through `useLayout()`, which reads the breakpoints from the CSS with `matchMedia`, for the few things CSS alone can't do: drawing a table or a list, the board's stage strip, and the charts' labels. Touch screens are `(any-pointer: coarse)`, as a Tailwind variant for the 44px tap areas and 16px fields, and `useTouch()` for code. The charts' tooltips open on a tap on a touch screen, and `useTapTooltip` in `charts/geometry.ts` closes them on a tap anywhere outside the chart, which Recharts doesn't do itself.
- **Keeping your place:** what a person is doing never lives in a component that a layout change swaps out. A table's search, sort, filter and page are in the address. A form, a dialog and the top bar's search box are the same component in every layout, changed by CSS alone, so turning the device never re-mounts them and nothing typed is lost. Where a layout change does swap components, as between a table and a list, they read the same state.
- **Touch:** nothing needs hover. Whatever shows on hover also shows on focus and on a tap, and no control is shown only on hover. Pages scroll with the browser's own scrolling, and only the board, the pipeline's stage strip and the panels named in the area files scroll by themselves. No package is added for touch.
