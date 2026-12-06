The MVP is built and its automated tests pass. `docs/spec.md` describes the product as it stands, with its requirements and design, and `docs/TECH_STACK.md` has the stack. The MVP's intent and the build plan that was followed are in `docs/changes/mvp/`. Stage 6 is complete.

The docs were then reorganized for future changes: `docs/spec.md` now describes the whole product and is the authority, and each change gets its own `docs/changes/<branch name>/` folder with its `intent.md` and `plan.md`.

The spec was then split by product area: `docs/spec.md` is a short summary with the decisions, the terms and an index, and the detail lives in one file per area in `docs/specs/`. Nothing it says changed, only where it lives. `AGENTS.md`, `docs/REVIEW.md` and the reviewer and ui-check subagents now point at the area files.

## Build progress

- **Phase 1, a shell that runs:** done.
- **Phase 2, database, rules and sample data:** done.
- **Phase 3, the API:** done. At the 1,000 contacts, 500 deals and 5,000 activities limit, the dashboard's data arrives in about 22ms against a 200ms limit.
- **Phase 4, tables and forms:** done.
- **Phase 5, record pages and timelines:** done.
- **Phase 6, pipeline:** done. The first board used `@dnd-kit/sortable` and had a 241ms task at the limits, so it now has one draggable and a droppable per column, and slides the cards apart itself. The longest task while dragging into a 240-card column is under 60ms here, and about 150ms with the CPU slowed threefold, against the project owner's limit of about 250ms. It was 70ms to 180ms, which was over the limit on CI's two-core runner, until a card's text was memoized apart from the card, so the cards that slide aside during a drag only redraw their position. `@dnd-kit/sortable` is gone and the spec says why.
- **Phase 7, dashboard:** done. It was checked against the mockup at both sizes with sample data, an empty database and data at the limits.
- **Phase 8, finish the build:** done.

## Compared with the chosen mockup

The app was compared with `docs/mockups/4-chosen-design.html` using Playwright, at 1440 by 900 and 1280 by 720, with the sample data seeded for the mockup's date of Oct 31, 2026. The Pipeline matches the mockup exactly. The Dashboard's layout, figures and charts match to within a pixel, and its Recent activity list holds different entries, because the mockup's are examples. Organizations, Contacts and Deals aren't in the mockup, and use the same shell, colors and type.

## Review findings

The `mvp` branch was reviewed against `main` using `docs/REVIEW.md`. `npm test` passed at the time (657 tests), so none of these were caught by a test. Each was reproduced on a throwaway copy of the app. All of them are now fixed, with tests.

### Important

1. **Other local pages could reach the data.** Vite's default CORS setting trusts localhost origins, so a page on another local port could read and change every record through `/api`, and download `data/accountable.db` through `/@fs/`. Outside websites were still blocked. (Spec: Security) Fixed: CORS is off in Vite, and it serves only `frontend/` and the packages.
2. **Show more blanked the timeline at 500 entries.** The list asked for a growing `limit`, the API caps `limit` at 500, and the 422 that followed emptied the list. (A5) Fixed: timelines load a page at a time, and a failed Show more keeps what's showing.
3. **Changing the stage overwrote a typed close date.** Moving between open stages cleared it when adding a deal and put back the saved date when editing one. (S1, F8) Fixed.
4. **Deleting the only row on the last page left an empty table with no paging.** The page number stayed in the address, so a refresh didn't help. (T5) Fixed: an address past the end moves to the last page.
5. **Overlapping moves lost their messages.** Only the latest move showed its message, and a failed first move said nothing. (P4, P8) Fixed: the messages run for every move, even after leaving the board.
6. **A failed read showed a blank page with no message.** This covered the dashboard, the tables, the pipeline, the record pages and the timelines. Fixed: each says so and offers Try again. (N6)

### Nits

1. **Bad addresses:** `/deals/abc` and very large ids showed a blank page, a very large id was a 500 from the backend, and an unknown address showed React Router's developer error page with no top bar. (N4, Q2) Fixed.
2. **Invisible save error:** an error on a field the form doesn't show, such as logging an activity on a deal that has since been deleted, showed nothing. Fixed: it shows as a message.
3. **The dashboard's won links used a text search for "won"**, so an open deal called "Wonderland rollout" appeared among the wins. (H2) Fixed: they filter on the stage.
4. **The activity delete dialog didn't name the activity.** (D1) Fixed.
5. **`components/Shell.tsx` imported from `crm/`**, which the plan's layout rules don't allow. Fixed, and a test now enforces the rule.

### Found while testing the same ideas elsewhere

Applying each failure above to other features turned up these, all fixed:

- **A failed read looked like real data:** the Pipeline showed $0 totals and Contacts showed zero counts.
- **Forms hid failed reads:** the contact form offered "No organizations match" and an Add button, the deal form's button did nothing, and a delete dialog stayed on "Checking what's linked" for good.
- **Input the backend couldn't store crashed it with a 500:** text with no valid encoding in any text field, and an activity time at the very start or end of the calendar.
- **The When box dropped the seconds:** an activity logged just now sorted below things that happened moments earlier, and any edit quietly moved its time.
- **A double click sent twice:** in Chrome, an instant double click logged an activity twice, and sent a delete twice, which could leave the dialog open with an error. Saving an organization, contact or deal was already safe.

### What the tests now cover

`backend/tests/test_every_route.py` takes the list of routes from the app, so a new route gets its checks automatically. `e2e/security.spec.ts` goes through the Vite address, because the old security tests only reached the backend. `e2e/failures.spec.ts` runs each failure across every screen it applies to.

That brought `npm test` to 1,291 tests. The new ones were also run against the code as it was before the fixes: 123 backend, 64 frontend and 54 end-to-end tests fail there. The rest pass on both, because they guard behavior that was already right.

## Second review

A second review of the `mvp` branch against `main` using `docs/REVIEW.md` found these, with all 1,291 tests passing. Each was reproduced in Chrome or with a test before the fix, and all are now fixed, with tests.

### Important

1. **A failed refresh said nothing.** A screen only reported a failed read if it had nothing to show, so the dashboard could keep showing $84,500 with $184,500 on the server. A test asserted this on all 11 screens, which is why nothing caught it. (N6) Fixed: the screen keeps what it has, says "Couldn't refresh this, so it may be out of date" and offers Try again.
2. **Two failed moves could leave a card in the wrong place.** Each failure put back a copy of the whole board, and the later copy still held the earlier move. With the backend gone, a card stayed in Won under a message saying it was back, with the wrong board total. Ticks did the same. (P4) Fixed: the board shows what the server has confirmed plus the moves still on their way, and a failed tick puts back only its own follow-up.
3. **The first load could stay blank.** Any good reply cleared the connection message without reading again what had failed, which left no message and no Try again. (N5) Fixed: whichever reply shows the connection is back, what failed is read again.
4. **Ids were reused.** Deleting the newest record freed its id for the next one, so an old address opened a different record. (N4) Fixed: the `0002` migration rebuilds every table so ids are never reused, and `data/accountable.db` picks this up by itself at the next start, keeping every row. Migrations now run in one transaction with foreign keys off, because rebuilding a table with them on deletes linked activities and blanks links.

### Nits

1. **Ticks could flicker back:** two quick ticks read everything again after the first, which brought the second back for a moment. Fixed: it reads once, after the last.
2. **Empty-looking picker:** while its list loaded, the contact form said "No organizations match" and offered Add. Fixed: the form waits, as the deal form does.
3. **Timeline paging:** a change in another window could repeat or skip an entry on Show more. Fixed: each entry shows once, and the timeline reads again if the list moved.
4. **Website checks disagreed:** the browser passed `http:example.com` and the backend refused it. Fixed: both now run the same cases from `shared/website-cases.json`.
5. **Raw SQL:** the check constraint was a SQL string. Fixed: it's a SQLAlchemy expression, and a test now enforces that.

Three smaller points from the same review are fixed too:

- **Stale error:** adding a contact from the deal form filled in the organization but left "Choose an organization" showing.
- **A card moved above itself:** an API call that moved a card across columns with itself as the place left it unplaced, tied with another card. It now goes to the end. The app can't send this.
- **The spec's file tree** now lists `test-plan.mjs`, `test-report.mjs` and `test-servers.mjs`.

`npm test` now runs 1,352 tests.

## Third review

A third review of the `mvp` branch against `main` using `docs/REVIEW.md` found these, with all 1,352 tests passing.

### Important

1. **"Today" froze in an open tab.** The top bar's date and the Late and Overdue chips read the clock once while drawing. A tab left open overnight kept yesterday's date until a full reload, and a deal due yesterday didn't show as late on the Pipeline. Reproduced in Chrome by moving the clock past midnight. (T8, P6) Fixed: `lib/useToday.ts` checks the clock every minute and whenever the window is used again, because timers stop while a laptop sleeps. The dashboard reads its figures again when the day changes, because the backend works them out for one day. The 16 new tests were also run against the code before the fix, and all but the one guarding against needless reads fail there.
2. **The fixes from the first two reviews weren't committed.** `frontend/vite.config.ts` had neither `cors: false` nor `fs.allow`, and the `0002` migration wasn't tracked. Fixed: both are committed.

### Nits

Both still open:

1. **Clear search also clears the filter:** with a status or stage filter on, it drops the filter as well as the search, though T7 only mentions the search. A test asserts this for the won list, so it's deliberate, but the spec doesn't say so.
2. **SQLite handling outside `db.py`:** `crm/timeline.py` works around SQLite returning union columns as text, and the plan keeps SQLite-specific code in `db.py`. It's harmless today.

`npm test` now runs 1,368 tests.

## Dark mode

The `dark-mode` change, built to `docs/changes/dark-mode/plan.md`. A sun and moon button at the right end of the top bar switches every page between light and dark mode. Light is the default, and the choice is remembered in this browser and applied before the first paint.

- **Light mode is unchanged.** Before any change, every screen, dialog, the picker, a message and the not-found page were screenshotted in light mode at 1440 by 900. After moving every color to a token, and again after moving the stylesheet into `index.html`, they matched pixel for pixel. After the toggle went in, the only difference on every screen is the right end of the top bar.
- **Colors live in `styles.css` only.** `layout.test.ts` fails on any hex, `rgb()` or palette color elsewhere, and on a `var(--color-…)` that names no token. Tailwind's own palette is cleared. Shadows have color tokens, because Tailwind copies a shadow's value into its utility, where a dark value wouldn't reach it.
- **Contrast:** `tokens.test.ts` recomputes every pair in both modes with the WCAG formula. Every figure already in the spec was right. Three new rows went into the token table.
- **Found in the dark walk-through:** the revenue chart's money labels sat on the Sea Green fill in Sea Mist, at 1.3:1. A label on the fill is now in Midnight, and one above it in ink, which leaves light mode as it was.
- **Checked by hand in Chrome**, in dark mode at 1440 by 900 and 1280 by 720, with sample data and an emptied database: every screen, both dialogs, the picker, a message, a chart tooltip, the drag slot and the date boxes, with no console errors. The stored mode puts the class on `<html>` before React mounts, and with storage refused the app opens light with nothing in the console.
- **Screenshots** of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.
- **`npm run check` passes**: 764 backend, 725 frontend, 221 end-to-end and 7 speed tests. The first full run had one failure, `pipeline.spec.ts`'s "a deal dragged back from Won follows the rules", which drags in light mode and doesn't touch the theme. It then passed 3 times alone, 108 of 108 with the whole pipeline spec repeated 3 times on 8 workers, and in the next full run. It wasn't reproduced, so its cause is unknown.
- **Still to do:** the project owner uses both modes and has the final say on how dark mode looks.

### Review

A review of `dark-mode` against `main` using `docs/REVIEW.md` found no Important findings, so nothing was changed. These stay open:

1. **A money label across the edge of the revenue chart's fill** takes one color, so part of it can fail contrast in dark mode. Not reproduced.
2. **The toggle reads its first state from storage**, not from the class on `<html>`, so the two could disagree if the Shell ever remounted after another tab changed the mode. The Shell doesn't remount today.
3. **Nit:** the spec's "Text on bright fills" row leaves out the timeline's Call, Email and Note icons and the selected Contacts filter pill.
4. **Nit:** Q5 sits between Q3 and Q4 in the spec.
5. **Nit:** `tokens.test.ts` compares the dark and light token names in order, so reordering the `html.dark` block would fail it with nothing wrong.

### Harness

- **The Stop hook ran in the wrong folder.** It used the folder Claude's shell was last left in, so after a command in `frontend/` it failed with `Missing script: "check:quick"` though nothing was wrong. It now runs from the project root. Checked by running it with the shell in `frontend/`: the old hook fails, the new one passes.
- **The spec fell short of the code in every review so far**, including this one, so `AGENTS.md` now says to check each list and table the change touches.
- **The one-off `pipeline.spec.ts` failure** has happened once. If it happens again, find its cause rather than rerunning.

## Running Accountable

Accountable is shared on the web. Its data and its sign-ins live in Supabase, and the app itself runs on Render. You can also run it on your own computer, either against the shared data in Supabase or on a local copy that touches nothing shared.

### Install two things, once

1. **Node**, version 24 or later: get the LTS installer from <https://nodejs.org>.
2. **uv**: follow the steps at <https://docs.astral.sh/uv/getting-started/installation/>.

You'll also need Google Chrome, which is the one browser Accountable is tested with.

### Set up Supabase, once

Accountable needs a Supabase project. The free plan is enough. Create one at <https://supabase.com>, and keep the database password you choose, because it goes in `DATABASE_URL`.

Then, in the project's dashboard:

1. **Turn off sign-ups.** Under Authentication, Sign In / Providers, turn off "Allow new users to sign up", and leave "Allow anonymous sign-ins" off. This step matters: the publishable key is in every browser, so with sign-ups on, anyone could make themselves an account and read everything.
2. **Use the asymmetric signing keys.** Under Project Settings, JWT Keys, the current key must be an asymmetric one (ECC P-256), not the legacy shared secret. New projects already have this. On an older project, migrate the JWT secret and rotate to the new key there. Accountable checks each sign-in against the keys Supabase publishes, and if there are none, `npm start` stops and says so.
3. **Add the people.** Under Authentication, Users, choose Add user, then Create new user, with their email and a password, and tick Auto Confirm User. Give them a display name if you want one shown: anyone without one shows by their email. Tell them their password yourself, as Accountable has no password reset. To remove someone, delete them there. They keep their name on what they added, and can keep working for up to an hour, until their sign-in runs out.

### Fill in `.env`, once

Copy `.env.example` to `.env` in this folder, and fill in its three values from the dashboard. `.env` is ignored by git, so the values never reach the repo.

- `SUPABASE_URL`: the Project URL, under the Connect button at the top of your project. It looks like `https://abcdefgh.supabase.co`.
- `SUPABASE_PUBLISHABLE_KEY`: the publishable key, under Project Settings, API Keys. It starts `sb_publishable_`. It's the only key the browser ever holds. Never use the secret key.
- `DATABASE_URL`: under the Connect button, the **Session pooler** connection string, with `[YOUR-PASSWORD]` replaced by the database password. It looks like `postgresql://postgres.abcdefgh:PASSWORD@aws-0-us-east-1.pooler.supabase.com:5432/postgres`. Don't use the direct connection, which is IPv6 only, so Render's free plan can't reach it, or the transaction pooler on port 6543, which breaks the prepared statements Accountable's database driver uses.

If `DATABASE_URL` is left out, Accountable uses a local file, `data/accountable.db`, instead of Supabase. If either Supabase setting is missing, `npm run dev`, `npm run build` and `npm start` stop and say which one, and where to find it.

### Start it

Open a terminal in this folder and run:

```
npm run dev
```

The first time, this downloads what Accountable needs, so it takes a few minutes. When it's ready it prints an address:

```
Accountable is running at http://localhost:5173
```

Open that address in Chrome and sign in. Keep the terminal window open while you use Accountable. It needs an internet connection, to reach Supabase.

`npm run dev` works on the shared data in `DATABASE_URL`, so whatever you try there changes the team's real records. The first start against a new Supabase project builds its tables and fills them with the sample data.

If it says a port is in use, Accountable is probably already running in another window.

### Try things without touching the shared data

```
npm run dev:local
```

This starts Accountable on the local file `data/accountable.db`, with a stand-in for Supabase's sign-in on this computer. It needs no `.env` and no internet connection. Sign in with the test account it prints:

- Email: `test@accountable.example`
- Password: `accountable-local`

That account works only with the local stand-in, never with Supabase. The ui-check subagent uses this too.

### Stop it

Click on the terminal window and press Ctrl+C.

### Run the built app, as Render does

```
npm run build
npm start
```

`npm run build` builds the frontend into `frontend/dist`, reading `.env` for the two Supabase settings. It warns that one chunk is over 500kB, which is expected and doesn't fail the build. `npm start` runs the migrations, then serves the built app and the API together at <http://localhost:8765>, signed in against Supabase.

### Deploy to Render

1. Push the branch to GitHub.
2. In Render's dashboard, choose New, then Blueprint, and pick the repository. Render reads `render.yaml`: one free web service called `accountable`, which installs the Python and npm packages, runs `npm run build`, and starts with `npm start`.
3. Render asks for the three settings, `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, because `render.yaml` names them without values. Enter the same values as in `.env`. They can be changed later under the service's Environment.
4. When the deploy finishes, open the service's `onrender.com` address and sign in.

Each later push to the branch Render follows deploys again. A failed migration stops the new version starting, and Render keeps the last one running. On the free plan the service stops after a quiet spell, and the next visit waits up to about a minute while it starts. Supabase's free plan pauses a project unused for a week, until it's restored in Supabase's dashboard.

### Start again from the sample data, or start with your own

These work only on a local database. They refuse to touch Supabase, so nobody can wipe the shared data by accident.

- `npm run seed` replaces everything with fresh sample data.
- `npm run empty` removes everything, so you can type in your own records.

Both tell you what will be lost and only go ahead if you type `yes`. Both are safe with the app running: refresh the browser to see the result.

### Back up your data

Supabase's free plan keeps no backup you can restore, and Accountable has no export, so a delete in the shared data can't be undone. A local database lives in one file, `data/accountable.db`: copy that file somewhere safe to back it up.

### Not yet proven

Accountable has only been run on a Mac. It's built to work the same on Windows and Linux, but nobody has tried it there yet. Safari and Firefox may work, but only Chrome is checked.

## Running the tests

`npm test` runs the type check and every test: backend, frontend and end-to-end. It takes about two minutes on a 10-core Mac, and ends with a short summary. It keeps going if one part fails, names what failed at the end, and exits with an error. A leftover `.only` in a test also counts as a failure, because it would quietly skip other tests. It uses its own temporary databases and its own stand-ins for Supabase's sign-in, and never reads `.env`, so it never touches your data or reaches Supabase.

The end-to-end tests run side by side, using a number of workers chosen from your computer's cores and memory, so a smaller computer runs fewer at once and takes longer. To set the number yourself, for example while the computer is busy, run `ACCOUNTABLE_TEST_WORKERS=2 npm test`. The speed tests always run last and alone, so their timings are fair.

## Code checks

`npm run check` runs Prettier, ESLint, ruff format, ruff check, ty and gitleaks side by side, then `npm test`, and fails if any of them fails. `npm run check:quick` is the same without the end-to-end and speed tests, and `npm run format` fixes the formatting. gitleaks has to be installed separately, for example with `brew install gitleaks`. `npm test` now also fails if either suite of unit tests has less than 80% coverage.

Turning the checks on found work across the repo, and all of it is fixed without disabling a rule:

- **Formatting:** Prettier and ruff format reformatted the frontend, e2e, scripts and backend.
- **Complexity over 15:** the contact, deal and organization forms, `api()`, the data table and the board's keyboard moves were split into smaller functions and components.
- **React Hooks:** the board no longer writes refs during render, the forms use `useWatch`, and the data table's search box no longer sets state in an effect. `useAddress` now says when the address has settled, and the box goes back to showing the address then.
- **Accessibility:** the board's pick-up handlers moved from a plain div onto the card links, and the record picker's button names the list it controls.
- **Backend types:** a typed `inserted_id` helper, `scalar_one()` for counts, routes that build their reply models, and `Annotated` dependencies for FastAPI.
- **Coverage:** frontend unit coverage went from 56% to about 97%, with new tests for the pages, shell, app, charts, board and stage chips. The backend is at about 99%.

`npm run check` passes: 764 backend, 533 frontend, 212 end-to-end and 7 speed tests.

## Hooks

Three hooks now run checks without being asked. `docs/TECH_STACK.md` says what each one does.

- **Pre-commit, with lefthook:** formats the staged files and puts them back in the commit, then runs ESLint, ruff check, ty, the frontend's TypeScript check and gitleaks. It takes about a second. Tested by staging badly formatted JavaScript and Python, which went in reformatted, and then an unused variable, a wrong Python return type, a TypeScript type error and a GitHub token, each of which stopped `git commit`.
- **Claude Code Stop hook:** runs `npm run check:quick` when Claude finishes a turn and sends any failure back once. Its first real run caught missing Node globals in ESLint for `.claude/hooks/`, now fixed.
- **Claude Code `.env` guard:** refuses Edit, Write, MultiEdit and NotebookEdit on `.env` and `.env.*` other than `.env.example`, and shell commands that name one.

## CI

`.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It installs gitleaks 8.30.1, checking its checksum, and scans the whole history and the files before anything else, so a leaked secret fails the run straight away. Then it installs Node 26 and the latest uv, with `astral-sh/setup-uv@v10.4.2`, and runs `npm run check:quick`. It uses no secrets.

CI now leaves out the end-to-end and speed tests: it runs `npm run check:quick` rather than `npm run check`, and the step that uploaded the Playwright report when the run failed is gone, since only those tests wrote it. `npm run check` on your own machine still runs them before work is called finished.

`npm test` keeps Playwright's output in a temporary folder that it deletes, so when `CI` is set it also writes an HTML report for each Playwright run to `playwright-report/main` and `playwright-report/speed`. Prettier and ESLint skip that folder. CI no longer runs Playwright, so this only matters when `CI` is set by hand with `npm run check`.

## Subagents

Two project subagents in `.claude/agents/`, both on Sonnet, so a different model from the Opus session checks the work. If the session runs Sonnet, switch the reviewer to Haiku. Claude Code loads new subagents when a session starts.

- **reviewer:** reviews a branch, a commit or a range against `docs/REVIEW.md`, including work not yet committed or tracked. It reads the change's `intent.md` and `plan.md`, the spec, the standards and the past reviews in this file, and looks every time for what those reviews found. It reports Important findings, at most five nits, what each pass covered, and a verdict. It has Read, Grep, Glob and Bash.
- **The reviewer's hook,** `.claude/hooks/reviewer-read-only.mjs`, lets its shell run only commands that read: git's reading commands such as `diff`, `log`, `show`, `status` and `grep`, `git branch` only to list, and `grep`, `rg`, `cat`, `head`, `find` and the like, joined by pipes, `&&`, `||` or `;`, with output going nowhere but `/dev/null`. It refuses `$( )`, backticks, subshells and everything else, saying why and what's allowed, and `onFailure: block` refuses the command if the hook itself fails. Hooks in an agent file only run once the folder is trusted. Tested with 74 cases in `.claude/hooks/reviewer-read-only.test.mjs`, three of which run the script the way Claude Code does, and by running the configured command through the shell: `git diff --merge-base main` went ahead, and `git commit` and `npm test` were refused with exit code 2.
- **ui-check:** checks the running app with the Playwright MCP server against the brand skill and `docs/spec.md`, following the spec where it departs from the brand on purpose. Unless told otherwise, it checks:
  - every page in `frontend/src/App.tsx` at 1440 by 900 in light and dark mode
  - the Dashboard and the Pipeline at 1280 by 720 in light mode
  - once each: the dialogs, keyboard focus, a chart tooltip, search and sort through the address, and that the device's dark mode setting is ignored

  It compares the Dashboard and the Pipeline with the chosen mockup and the dark-mode screenshots. It reports what's broken, what's off-brand, at most five nits, what it couldn't check and what looked right.
- **ui-check's screenshots** go in `.playwright-mcp/` as `<page>-<mode>-<width>.png`. Playwright resolves a bare filename against the project folder, where `git add .` would commit it, so every filename starts with `.playwright-mcp/`.
- **ui-check's limits:** its tools are Read, Grep, Glob and the Playwright tools that look, with none that type, drag, upload or run code. Its instructions keep it from saving, deleting, ticking follow-ups, moving cards, pressing Enter or Space, sending requests or writing storage from page scripts, and opening anything but the local app. It has no hook, so those rules rest on its instructions and its tool list.

Still to do: try each one, as Week 1 Day 5 asks. Run ui-check on the Dashboard and the Pipeline with the app running, and the reviewer on the commit "Deploy: harness improved".

## Sign-in, search and a user menu

The `multi-user` change, built to `docs/changes/multi-user/plan.md`. A small team now shares one Accountable on the web: everyone signs in with Supabase Auth, works on the same data in Postgres on Supabase, and sees who added and last changed each record. A search box in the top bar finds organizations, contacts and deals by name, and a menu under your initials holds the theme, now Light, Dark or System, and Sign out. The sun and moon button is gone. [How to run it](#running-accountable) is above.

- **Phase 1, sign-in and the database:** built. `DATABASE_URL` replaces `ACCOUNTABLE_DB` everywhere. The backend checks the sign-in token on every `/api` request in `backend/accountable/auth.py`, before anything else, and every record and activity records who added and last changed it, through migration `0003_people`. Ids, values and positions are 64-bit on Postgres, and every table has row level security on. The browser signs in through `frontend/src/lib/auth.ts`. `npm run dev:local`, `npm run build`, `npm start`, `render.yaml` and `.env.example` are new, and the tests sign in through a stand-in for Supabase Auth, `scripts/auth-stand-in.mjs`, so they never reach Supabase.
- **By hand against a real Supabase project:** signing in and saving data were checked with `npm run build` and `npm start`. This was the first time anything ran on Postgres.
- **Phase 2, search:** built: `GET /api/search` and `frontend/src/crm/Search.tsx`. At the limits it's checked in `backend/tests/test_limits.py` and `e2e/stress.spec.ts`.
- **Phase 3, the user menu:** built: `frontend/src/components/AccountMenu.tsx`, and System in `frontend/src/lib/theme.ts` and the inline script, following the device from the moment the page loads.
- **The spec** was corrected to match what was built, including how a removed person's sign-in ends, a renamed person's name, the signing keys being unreachable, refused storage, the test harness, `render.yaml` and the libraries.
- **New packages:** `psycopg[binary]`, `PyJWT[crypto]` and `@supabase/auth-js`. The plan makes the case for each.

### Still to do

1. **Deploy to Render by hand**, following [Deploy to Render](#deploy-to-render), and sign in at its `onrender.com` address as two people. Nothing has run on Render yet.
2. **Whether Render's `.venv` survives from build to start.** `scripts/start.mjs` runs `uv run --no-sync`, which expects the build's `uv sync` to have left `.venv` in place. If the first deploy can't find uvicorn or the packages, drop `--no-sync` from `scripts/start.mjs`, so the start syncs them itself.
3. **The rest of the by-hand check:** signing in as a second person in another browser, the success criteria by hand, and ui-check on `npm run dev:local`, signed in and out, in Light, Dark and System, at 1440 by 900 and 1280 by 720.
4. **Review**, then `docs/IMPROVE.md` before the merge.
