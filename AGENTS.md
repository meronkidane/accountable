# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today, and it's the authority on how Accountable behaves.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: coding standards to follow when writing code and tests
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding that change's `intent.md` (what the change is for) and `plan.md` (how it gets built)

Only read the folder for the current change, the one named after the branch you're on. The other folders are a record of past changes, and what they did is already in `docs/spec.md`. When a change alters how the product behaves or how it's built, update `docs/spec.md` to match before calling it finished. Every review so far has found the spec short of the code, so for each list or table in the spec that the change touches, check that it names every place the code now does the thing, and keep numbered requirements in number order.

Update `docs/STATUS.md` when you finish a piece of work

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

## Testing

Run `npm run check` from the project root before calling any work finished, and fix failures until it passes. It runs Prettier, ESLint, ruff format, ruff check, ty and gitleaks, then `npm test`, and fails if any of them fails. Fix what it finds, and don't weaken a rule to get past it. If a rule doesn't suit the project, ask first. `npm run check:quick` skips the end-to-end tests for a faster loop while working, and `npm run format` fixes the formatting.

`npm test` runs the type check, the backend unit tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright), fails if unit test coverage is under 80%, ends with a summary, and exits with an error if any of them failed. It takes about two minutes on 10 cores, and uses its own temporary databases. It picks the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm test` sets it by hand.

Pytest and Playwright refuse to start on their own, because `npm test` is what sets up those databases.
