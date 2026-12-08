This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, or in a local SQLite file for `npm run dev:local` and the tests, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new. It reaches Postgres with `psycopg[binary]`. Alembic migrations update the tables when they change, so later features don't wipe real data, and they run by themselves when the backend starts.

Supabase Auth handles signing in, with an email and password. The browser signs in with `@supabase/auth-js` and sends the token with every API request, and the backend checks it with `PyJWT[crypto]` against Supabase's published signing keys. The settings, `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, live in `.env`, which git ignores, and in Render's settings.

The app is deployed to Render's free plan as one web service, described in `render.yaml`: FastAPI serves the built frontend and the API, and the migrations run when it starts.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` fetches whatever is missing on the first run, then starts the backend and the frontend together against the database in `DATABASE_URL`, and prints the app's address
- `npm run dev:local` does the same on a local SQLite file, with a local stand-in for Supabase Auth and a test account, needing no `.env` and no internet connection
- `npm run build` builds the frontend, and `npm start` serves it and the API from FastAPI, as Render does
- `npm test` runs all the tests and fails if any test fails, or if unit test coverage is under 80%
- `npm run check` runs Prettier, ESLint, ruff, ty, gitleaks and `npm test`, and fails if any of them fails. `npm run check:quick` leaves out the end-to-end tests
- `npm run format` fixes the formatting

Hooks run some of these by themselves:

- A lefthook pre-commit hook, in `lefthook.yml`, formats the staged files with Prettier and ruff format and puts them back in the commit, then runs ESLint, ruff check, ty, the frontend's TypeScript check and gitleaks on what's staged. It also refuses the commit while any new file is neither staged nor in `.gitignore`, naming each one, and `LEFTHOOK_EXCLUDE=untracked git commit` leaves them out on purpose. It leaves out the tests, so a commit stays quick. `npm install` sets it up, through the `prepare` script
- Claude Code's hooks, in `.claude/settings.json` with their scripts in `.claude/hooks/`: when Claude finishes a turn, it runs `npm run check:quick` from the project root, wherever Claude's shell was left, and sends any failure back to Claude once to fix, then lets it stop; and it refuses any change Claude tries to make to `.env`, or to `.env.*` other than `.env.example`
- The reviewer subagent's hook, in `.claude/agents/reviewer.md` with its script in `.claude/hooks/reviewer-read-only.mjs`: the reviewer's shell may run only commands that read, such as `git diff`, `git log`, `git show`, `grep` and `cat`, joined by pipes, `&&`, `||` or `;`. It refuses anything else, including `$( )`, backticks and output sent to a file, and says what's allowed. If the hook itself fails, the command is refused too. Its tests run with the frontend's unit tests
- GitHub Actions, in `.github/workflows/ci.yml`: one job, `check`, on every push to any branch. It installs gitleaks and scans the whole history and the files first, so a leaked secret fails the run straight away, then installs Node and the latest uv and runs `npm run check:quick`: the static checks and the unit tests, without the end-to-end and speed tests, which run locally in `npm run check`. It uses no secrets
- `npm run seed` resets a local database to the sample data, after asking
- `npm run empty` empties a local database, after asking. Both refuse to touch Supabase

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome and Playwright's own WebKit, Safari's engine, at laptop, tablet and phone sizes, with touch for the last two. `npm test` fetches WebKit the first time, which needs an internet connection that once. They start the app themselves, each worker with its own stand-in for Supabase Auth, so `npm test` needs nothing else running.

The tests use SQLite databases of their own and never read `.env`, so running them never changes your data and never reaches Supabase.
