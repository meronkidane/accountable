# Quality, security and testing

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Quality

- **Q1.** At 1,000 contacts, 500 deals and 5,000 activities: the dashboard's data arrives in under 200ms, a table opens in under a second, a search keystroke updates within 100ms, and dragging a card stays smooth.
- **Q2.** No errors in the browser's console, on any screen, at any time.
- **Q3.** All controls can be reached by keyboard, with a visible focus ring. Animations respect the system's reduced motion setting.
- **Q5.** Text meets the same contrast rules in dark mode as in light mode, listed under [color tokens](design.md#color-tokens).
- **Q4.** Chrome is the supported browser.

## Security

There's no sign-in, so the app relies on being reachable only from this computer:

- The backend and Vite listen on the local machine only.
- No cross-origin access is allowed, and the backend's trusted host check accepts only `localhost` and `127.0.0.1`. This stops other websites in the same browser from reading or changing customer data.
- The same goes for Vite, because it's the address the browser uses and it sits in front of the backend. Its CORS support is off, since by default it trusts pages on other local ports, and it serves only `frontend/` and the packages, since by default it serves the whole repo, database included.
- The API accepts only JSON request bodies.
- Website links must be `http` or `https`, so a saved value can't run a script when clicked.
- The database file stays out of git, which `.gitignore` already handles.

## Testing

`npm test` runs a TypeScript type check, because Vite doesn't check types, then all three layers, and uses a database of its own. The backend and frontend unit tests each fail if their coverage is under 80%: lines and branches for the backend, and statements, branches, functions and lines for the frontend. `frontend/src/main.tsx`, which only mounts the app, and the test helpers are left out of the frontend's figure.

`npm run check` runs these checks side by side, then `npm test`, and ends with a table of what passed:

- Prettier and ESLint across the TypeScript and JavaScript, with ESLint's recommended rules plus `typescript-eslint`'s, React Hooks' and jsx-a11y's recommended rules. Warnings count as failures.
- ruff format and ruff check across `backend/`, with ruff's default rules.
- A cyclomatic complexity of at most 15 per function: ESLint's `complexity` rule and ruff's `C901`.
- ty across `backend/`. The frontend's type check runs inside `npm test`.
- gitleaks over the git history and over the working folder. The working folder scan skips the git-ignored `.env`, which is where local secrets belong, and installed packages and test output.

`npm run check:quick` is the same without the end-to-end and speed tests. Neither one weakens a rule with a disable comment: code that breaks a rule gets fixed.

**Backend (pytest)**, on a fresh temporary database each test:

- Every row of the stage rules, with today's date fixed, including hand-set probabilities and blank main contacts
- Delete outcomes and the counts in `delete-impact`
- Required fields, and the rules on blank links
- Dashboard figures against a small dataset with known answers, including month boundaries, an edited close date and a reopened deal
- The funnel, including skipped stages, a deal moved backwards, a lost deal and a deal added at Won
- All three timelines, with no duplicates
- Sample data meets every line of M3, including when seeded on the 1st of a month
- An emptied database stays empty after a restart
- Migrations build the same tables as `tables.py`

**Frontend (Vitest):** money and date formatting, including dates near midnight, expected revenue and board totals using the same cases as the backend, the deal form's stage behavior, and the table's search and sort. Vitest also runs the tests of the scripts in `scripts/` and of the reviewer subagent's hook in `.claude/hooks/`.

**End to end (Playwright Test)**, with the installed Chrome:

- Each Playwright worker has its own servers, on ports from 5200 and 8800, and its own temporary database, with `reuseExistingServer` off. If they reused a server, they could attach to a running copy of the app and change real data.
- Every test fails on any console error, and on any request to an address outside the computer. The second check proves the offline requirement.
- Drags use `page.mouse` with several small moves, because dnd-kit needs to see the pointer travel.
- A stress run fills a test database to the limits in Q1 and checks the timings. It runs last and alone, because timings need a quiet machine.
- Tests reach the app at 127.0.0.1, so a slow lookup of the name `localhost` can't stall them, and Chrome runs with `--disable-gpu`, because browsers compiling shaders side by side can hang on macOS.

| Area | Requirements | Where it's tested |
|---|---|---|
| Starting and landing on the dashboard | C1, C2, N1 to N5, M1 to M5 | `e2e/start.spec.ts` |
| Tables, forms, delete, reset, empty | T1 to T9, F1 to F9, D1 to D3, C3 to C6 | `e2e/records.spec.ts`, `e2e/data.spec.ts` |
| Contact filter and record pages | T6, R1 to R5 | `e2e/records.spec.ts` |
| Pipeline | P1 to P9, S1 to S6 | `e2e/pipeline.spec.ts` |
| Activities and timelines | A1 to A5, S2, H6 | `e2e/activities.spec.ts` |
| Dashboard figures | H1 to H8, S1 | `e2e/dashboard.spec.ts` |
| Look and brand | Visual design | Checked by eye against the chosen mockup |
| Five answers, two clicks | H9 | `e2e/problem.spec.ts`, then see decision 7 |
| Real use | Everything | By hand, below |
| Layout, console, keyboard, Chrome | N3, Q2, Q3, Q4 | `e2e/quality.spec.ts` |
| Light and dark mode, and remembering the choice after a reload | N7, N8 | `e2e/theme.spec.ts` |
| Dark mode contrast | Q5, [Color tokens](design.md#color-tokens) | `frontend/src/tokens.test.ts`, which also pins light mode's values and checks every token has a dark value, then by eye |
| Speed at the limits | Q1 | `e2e/stress.spec.ts` |
| Keeping data on this computer | Security | `e2e/security.spec.ts`, `backend/tests/test_every_route.py`, `backend/tests/test_security.py` |
| When things go wrong | N4, N6, F10, F11, D1, P4 | `e2e/failures.spec.ts`, `frontend/src/crm/forms/forms.test.tsx`, `frontend/src/crm/queries.test.tsx` |
| Layout rules, and no color named outside `styles.css` | [Layout rules](architecture.md#layout-rules), [Frontend](architecture.md#frontend) | `backend/tests/test_layout.py`, `frontend/src/layout.test.ts` |
| The inline mode script agreeing with `lib/theme.ts` | N8 | `frontend/src/theme-script.test.ts` |

**By hand:** before a change that touches what people see is called done, the agent uses what it touched in a real browser at 1440 by 900 and 1280 by 720, the way a salesperson would, with sample data and an emptied database. It looks at each screen it changed in both light and dark mode, compares it with the chosen mockup where the mockup shows it, and checks there are no errors in the console. Then the project owner uses it and has the final say, including on how it looks. Passing tests is necessary, but it isn't enough.
