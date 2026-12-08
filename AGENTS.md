# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It summarizes the whole product as it stands today, with the decisions, the terms and an index of the area files. Together with the area files it's the authority on how Accountable behaves.
- `docs/specs/<area>.md`: the detail for one area each, such as `docs/specs/deals.md`. After `docs/spec.md`, read only the area files the current change touches, as the index names them.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: coding standards to follow when writing code and tests
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding that change's `intent.md` (what the change is for) and `plan.md` (how it gets built)

Only read the folder for the current change, the one named after the branch you're on. The other folders are a record of past changes, and what they did is already in the spec. When a change alters how the product behaves or how it's built, update every spec file it affects in the same change, before calling it finished: the area files in `docs/specs/`, adding one if the change brings a new area, and `docs/spec.md` too if the summary, the decisions, the terms or the index change. Every review so far has found the spec short of the code, so for each list or table in the spec files that the change touches, check that it names every place the code now does the thing, and keep numbered requirements in number order.

Update `docs/STATUS.md` when you finish a piece of work

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

## Testing

Run `npm run check` from the project root before calling any work finished, and fix failures until it passes. It runs Prettier, ESLint, ruff format, ruff check, ty and gitleaks, then `npm test`, and fails if any of them fails. Fix what it finds, and don't weaken a rule to get past it. If a rule doesn't suit the project, ask first. `npm run check:quick` skips the end-to-end tests for a faster loop while working, and `npm run format` fixes the formatting.

`npm test` runs the type check, the backend unit tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright), fails if unit test coverage is under 80%, ends with a summary, and exits with an error if any of them failed. It takes about two minutes on 10 cores, and uses its own temporary databases. It picks the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm test` sets it by hand.

Pytest and Playwright refuse to start on their own, because `npm test` is what sets up those databases.

Don't edit files while `npm test` or `npm run check` runs: the end-to-end tests run against Vite, which reloads the app on every edit, and tests fail with nothing wrong. The summary names any file changed during the run. If it does, run again with nothing being edited before looking for a cause.
