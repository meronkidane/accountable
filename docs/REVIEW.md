# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and the change's `plan.md`:** the change does what `docs/spec.md`, the area files in `docs/specs/` it touches and `plan.md` say, with nothing missing and nothing extra.
- **Described by the spec:** flag any code that `docs/spec.md` and the area files don't describe, whether it's new behavior the change forgot to add to the spec or code the spec never covered. Check every area file the change affects was updated in the same change, that a new area has its own file, and that the index in `docs/spec.md` lists every area file.
- **Follows `docs/STANDARDS.md`:** the code and tests meet the coding standards there.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
