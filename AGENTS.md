# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far


## Commands

- `npm run dev`: start the app at http://localhost:5173 (backend on 8000)
- `npm test`: every test. It runs the frontend unit tests (Vitest), the backend tests (pytest), then the end-to-end tests (Playwright in Chrome), always all three, and exits with an error if any test fails. Run it before saying a piece of work is done, and fix any failures. `npm run test:frontend`, `test:backend` or `test:e2e` run one part while you work.
- `npm run seed`: replace the data with the sample data (`-- --large` for the large dataset, `-- --yes` to skip the question)
- `npm run api:types`: after an API change, regenerate `frontend/src/lib/api/openapi.json` and `schema.d.ts`

Update `docs/STATUS.md` when you finish a piece of work
