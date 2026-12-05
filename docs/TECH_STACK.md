This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new. Alembic migrations update the tables when they change, so later features don't wipe real data, and they run by themselves when the backend starts.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` fetches whatever is missing on the first run, then starts the backend and the frontend together and prints the app's address
- `npm test` runs all the tests and fails if any test fails, or if unit test coverage is under 80%
- `npm run check` runs Prettier, ESLint, ruff, ty, gitleaks and `npm test`, and fails if any of them fails. `npm run check:quick` leaves out the end-to-end tests
- `npm run format` fixes the formatting

Hooks run some of these by themselves:

- A lefthook pre-commit hook, in `lefthook.yml`, formats the staged files with Prettier and ruff format and puts them back in the commit, then runs ESLint, ruff check, ty, the frontend's TypeScript check and gitleaks on what's staged. It leaves out the tests, so a commit stays quick. `npm install` sets it up, through the `prepare` script
- Claude Code's hooks, in `.claude/settings.json` with their scripts in `.claude/hooks/`: when Claude finishes a turn, it runs `npm run check:quick` from the project root, wherever Claude's shell was left, and sends any failure back to Claude once to fix, then lets it stop; and it refuses any change Claude tries to make to `.env`, or to `.env.*` other than `.env.example`
- The reviewer subagent's hook, in `.claude/agents/reviewer.md` with its script in `.claude/hooks/reviewer-read-only.mjs`: the reviewer's shell may run only commands that read, such as `git diff`, `git log`, `git show`, `grep` and `cat`, joined by pipes, `&&`, `||` or `;`. It refuses anything else, including `$( )`, backticks and output sent to a file, and says what's allowed. If the hook itself fails, the command is refused too. Its tests run with the frontend's unit tests
- GitHub Actions, in `.github/workflows/ci.yml`: one job, `check`, on every push to any branch. It installs gitleaks and scans the whole history and the files first, so a leaked secret fails the run straight away, then installs Node and the latest uv and runs `npm run check`, with the Google Chrome already on GitHub's runner. In CI, `npm test` also writes an HTML Playwright report to `playwright-report/`, which the job uploads if it fails. It uses no secrets
- `npm run seed` resets the database to the sample data, after asking
- `npm run empty` empties the database, after asking

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
