# Status

## Done

- Plan: `docs/intent.md` agreed, after an interview that settled the gaps in scope, users, constraints and success criteria.
- Design: `docs/spec.md` written, with the requirements and the design for the MVP.
- Design: three mockups of the dashboard and pipeline made in `docs/mockups/`. Mockup C, Scoreboard, was chosen. Section 4 of the spec records the choice and what it settles, and 3.6 and 3.7 now match it.
- Build: `docs/plan.md` written, with the files that change, the order of work in ten phases, the risks, and the tests that prove it.
- Build: the MVP, following `docs/plan.md`, Phases 0 to 9. `npm test` passes: 55 frontend unit tests (Vitest), 152 backend tests (pytest) and 63 end-to-end tests (Playwright in Chrome), with none skipped, also from a fresh copy of the project.

## Waiting for answers

- The six concerns at the top of `docs/spec.md`. Until they're answered, the spec follows the recommendations.
- Early in a month, the change on last month (spec 3.7) always shows a drop, because part of a month is compared with a whole one.


## Running Accountable

**What you need, once:**

- **Node.js 24 or later**, from https://nodejs.org (the LTS installer is fine). Check with `node --version`.
- **uv**, which installs Python 3.12 and the backend's packages by itself. See https://docs.astral.sh/uv/getting-started/installation/ (on macOS or Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`; on Windows: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`). Check with `uv --version`.
- **Google Chrome**, for the app and for the end-to-end tests.

**Commands, from the project folder:**

| Command | What it does |
|---|---|
| `npm run dev` | Installs what's missing, then starts the backend and the frontend. Open http://localhost:5173. Ctrl+C stops both. On the first run it creates `data/accountable.db` with the sample data. |
| `npm run seed` | Replaces all your data with the sample data, after you type `yes`. `npm run seed -- --large` loads the large dataset instead, for trying speed. `-- --yes` skips the question. |
| `npm test` | Runs everything: the frontend unit tests, the backend tests, then the end-to-end tests in Chrome. The end-to-end tests use their own ports (8001, 5174) and database, so they run even while the app is open, and never touch your data. |
| `npm run test:frontend`, `npm run test:backend`, `npm run test:e2e` | One part of the suite. |
| `npm run api:types` | After changing the API: rewrites `frontend/src/lib/api/openapi.json` and its TypeScript types. A backend test fails if they're out of date. |

Your data is in `data/accountable.db`. Delete that file to start again from the sample data.

## What was found and fixed while testing

- Dropping a card on Lost could make the board loop and crash (dnd-kit's cards bouncing between columns). The board now holds its target until the layout settles.
- Text fields, the page titles and a few buttons had no visible focus ring: in Tailwind v4, `outline-none` also turns off the style of a later `focus-visible:outline-2`. Each now sets `outline-solid` too.
- In development, focus jumped to the page title on the first load, which could pull it out of the search box. It now moves only after a real page change, and never away from somewhere the person has already put it.
- Visually hidden text inside the board and the tables made the whole page scroll sideways at 320 pixels.
- The board shows the first 100 cards of a column with "Show more" (spec 3.9), and its cards no longer redraw their contents on every pointer move. With the large dataset, a drag costs about 25 ms per pointer move in a built app, and about 45 ms on the development server.

## Found in review (against `docs/REVIEW.md`)

The review of the `mvp` branch against `main` found these. Each is fixed, with a test that covers it. Afterwards `npm test` passes: 57 frontend unit tests, 156 backend tests and 64 end-to-end tests.

- **Important (bug), STAGE-4:** changing a deal between Won and Lost in the edit form kept its old close date. The form set today only when an open deal closed, and the backend let the form's unchanged date overwrite the today that the stage change had just set. Now the form sets today whenever the stage changes to Won or Lost, and the backend keeps today unless the request brings a different date.
- **Bug, A11Y-3 and PIPE-6:** Move up and Move down in a card's menu announced "moved" even when the server refused the move, just after announcing that it couldn't be moved. Now only a saved move is announced.
- **Security:** `.claude/settings.json` let every agent run any `sed` command without asking, including `sed -i` on any file, and the plan didn't call for it. Removed.
- **Nit, spec 3.2:** the records listed when a delete or a change of organization is blocked were sorted with case mattering. They now sort without regard to case, as the tables do.
- **Nit, ACT-2:** "Show older" in a timeline pages by offset, so an entry logged while a long timeline was open could show twice. The timeline now shows each entry once.

## The look, checked against mockup C

Screenshots of the running app beside `docs/mockups/c-scoreboard.html` at 1,440 pixels (LOOK-4), in `.playwright-mcp/compare/` (not committed). Fixed:

- The revenue chart is taller, starts at $0, and labels its best month, as the deals chart does.
- The headline tiles have the mockup's height, and "Show more" under the follow-ups has its soft gray fill.
- Card names on the board use the card's full width below their first line, so they wrap like the mockup's. The handle and More button keep their 32-pixel targets. Cards out of view skip rendering (`content-visibility: auto`), which keeps dragging with the large dataset as fast as before.
- The sample data no longer piles about 30 activities into the hour before it's loaded. Recent activity now shows stage changes and activities spread over the last day or two, like the mockup.

Kept as the spec says, where it differs from the mockup: "Show as table" (the mockup says "Table"), and 32-pixel icon buttons (the mockup draws 24).

## Notes for the hands-on check

- **Full reloads on the development server.** Moving between screens with the large dataset takes well under a second, and the API answers in about 20 ms. A full browser reload of the dashboard takes about 1.1 seconds on `npm run dev`, because the development server sends the code as hundreds of separate files. The performance test times moving between screens, as a person does once the app is open.
- **Main code chunk.** The production build's main chunk is about 870 kB before compression, mostly React Aria. Fine on one computer; Vite warns about it when building.
- **Not done by Claude:** the hands-on check (criterion 10), including a pass with VoiceOver or NVDA, and `npm run dev`, `seed` and `test` on Windows and Linux (RUN-2).
