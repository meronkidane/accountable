# Sample data, running, deploying and keeping data

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Sample data

- **M1.** A new database is filled with sample data. "New" means the database was only just created, not that its tables are empty, so an emptied database stays empty after a restart. For Supabase, new means its tables haven't been made yet, so the shared data starts as the sample data, the first time Accountable starts against it.
- **M2.** Sample dates are worked out from the day of seeding, so a fresh copy always looks current. Running `npm run seed` later refreshes a local database.
- **M3.** The content is fictional, realistic and the same each time, in these rough amounts:

| Record | About | Must include |
|---|---|---|
| Organizations | 24 | At least 6 industries |
| Contacts | 75 | Every status, with the main contact of every won deal a Customer |
| Deals | 80 | 36 open across all four open stages, at least 5 of them late, and some closing in each of the next 3 months |
| | | 32 won and 12 lost across the past 12 months, with a win in every month and an upward trend |
| | | At least 2 wins dated this month, even on the 1st |
| Activities | 300 | All three types, at least 6 overdue follow-ups and at least 10 upcoming |

- **M4.** Every sample deal has a full stage history, so timelines and the funnel look right from the start.
- **M5.** Emails and websites use the reserved `.example` domain, so nothing points at a real company.
- **M6.** Sample records name nobody as having added or changed them, so they show "Sample data", following [U8](people.md#requirements).

## Running and keeping data

- **C1.** `npm run dev` is the one documented command for working on Accountable. With Node and uv installed and the settings in `.env`, it fetches what's missing, starts the app and prints its address.
- **C2.** Accountable needs an internet connection, to reach Supabase. Apart from Supabase, it loads nothing from outside its own address, fonts included. The tests run with no internet connection.
- **C3.** Every change survives a browser refresh and a restart.
- **C4.** `npm run seed` resets a local database to the sample data. `npm run empty` removes every record from a local database. Both show how many of each record will be lost and go ahead only if `yes` is typed.
- **C5.** After `npm run empty`, every screen still works and invites the first record.
- **C6.** Both commands are safe to run while the app is running. A refresh shows the result.
- **C7.** `npm run seed` and `npm run empty` refuse to run against Supabase, or any database that isn't a local SQLite file, before asking anything, so nobody can wipe the shared data by accident. They say "This would wipe the shared data, so it won't run. Point DATABASE_URL at a local SQLite file to use it."
- **C8.** The app is deployed to Render's free plan as one web service, described in `render.yaml`. FastAPI serves both the built frontend and the API, the migrations run when it starts, and it answers at its `onrender.com` address.
- **C9.** `npm run build` then `npm start` run the built app on this computer the way Render runs it, signed in against Supabase.
- **C10.** `npm run dev:local` starts the app on a local SQLite database and a local stand-in for Supabase Auth, with no `.env` needed and no internet connection. It signs in with a test account whose email and password are printed when it starts, and which works only with the stand-in. It's for the ui-check subagent and for trying a change without touching the shared data.

## Settings

The settings live in `.env` at the project root, which git ignores, and in Render's own settings for the deployed app. `.env.example` lists them with no values.

| Setting | What it is |
|---|---|
| `DATABASE_URL` | The database. Supabase's Postgres for the shared data, or a `sqlite:///` address for a local file. If it's missing, the app uses `data/accountable.db`. |
| `SUPABASE_URL` | The Supabase project's address, for sign-in |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase's publishable key, the only key the browser holds |

If `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` is missing, `npm run dev` and `npm start` stop and say which one, and where to find it in Supabase's dashboard. `render.yaml` names the three settings without their values, which are entered in Render. Nothing in the repo holds a value.

The tests and `npm run dev:local` set their own settings and ignore `.env`, so they work with or without it and never reach Supabase.

## Commands and first run

| Command | What it does |
|---|---|
| `npm run dev` | Sets up if needed, starts the app against the database in `DATABASE_URL`, prints its address |
| `npm run dev:local` | The same, on a local SQLite database with a stand-in for Supabase Auth and a test account |
| `npm run build` | Builds the frontend into `frontend/dist`, for `npm start` and for Render |
| `npm start` | Runs the migrations, then serves the built frontend and the API from FastAPI, as Render does |
| `npm test` | Sets up if needed, runs the type check and all tests, fails if any fail or unit test coverage is under 80% |
| `npm run check` | Runs every code check and then `npm test`, fails if any fail |
| `npm run check:quick` | The same, without the end-to-end and speed tests |
| `npm run format` | Fixes the formatting, with Prettier and ruff format |
| `npm run seed` | Resets a local database to the sample data, after asking |
| `npm run empty` | Empties a local database, after asking |

`npm run dev` can't depend on any npm package, because on the first run none are installed. So `scripts/dev.mjs` uses only what comes with Node:

1. Check that Node is version 24 or later and that uv is installed. If not, say which is missing and how to get it, then stop.
2. Read `.env`, and stop if a Supabase setting is missing, as above.
3. Run `npm install` if `node_modules` is missing, or if `package-lock.json` is more than 2 seconds newer than `node_modules/.package-lock.json`. Compare that file and not the folder, because the folder's date doesn't reliably change and a needless install would break offline starts. npm writes the two files less than a millisecond apart, hence the margin. If an install fails with `node_modules` already there, warn and carry on.
4. Run `uv sync --frozen` on every start, with no date check. With nothing to do it takes about a millisecond and reaches no network. uv fetches Python 3.12 if needed.
5. Start the backend and frontend with concurrently, using `uv run --no-sync`, so nothing reaches for the network that doesn't need to.
6. When both answer, print `Accountable is running at http://localhost:5173` and to keep the window open while using it.
7. Ctrl+C stops both servers on every platform.

If a port is taken, stop and say "Port 5173 is in use. Is Accountable already running?". Scripts run through Node, with no shell-specific syntax, so they behave the same on all three platforms.

`npm run seed` and `npm run empty` run the same setup first, so they work before the first `npm run dev`. They accept `--yes` for tests. Without it, they ask, and if there's no one at the keyboard to answer, they stop without wiping anything.

`docs/STATUS.md` is where the run instructions live, because `README.md` is the course's own guide. Written for someone non-technical, it covers installing Node and uv, filling in `.env` from Supabase's dashboard, running `npm run dev`, keeping the window open, stopping with Ctrl+C, adding people in Supabase's dashboard, deploying to Render and entering the settings there, and that the seed and empty commands work only on a local database.

## Deploying

`render.yaml` describes one free web service. Its build installs the Python and npm packages and runs `npm run build`. Its start command is `npm start`, which listens on the port Render gives it. The migrations run inside that start, before the app answers, and a failed migration stops the start, so Render keeps the last version running.

Render's free plan stops the service after a quiet spell and starts it again on the next visit, which takes up to about a minute. The app shows the browser's own loading until then.

## Backend rules

Reset and empty delete rows inside a transaction and leave the file and tables in place. This is why they're safe while the app is running, and why an emptied database isn't treated as new.

A new SQLite database is built under a temporary name and renamed once the migrations and sample data are done. A new Postgres database is built and filled in one transaction, so an interrupted first start leaves no tables and the next start tries again.
