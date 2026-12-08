# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, the ui-check subagent's report and the agent's own walk-through, what the person corrected, what the checks caught, and where the harness itself misfired, such as a hook or check failing when nothing was wrong. If the review isn't in this session, read `docs/STATUS.md`. If it isn't there either, ask for it rather than guess, and record it in `docs/STATUS.md` under this change.
2. To tell whether a mistake has happened twice, compare it with the review sections of earlier changes in `docs/STATUS.md`. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Fix a misfiring hook or check straight away. Show that each fix works by reproducing the original failure before and after.
3. Remove anything out of date, including items in `docs/STATUS.md` marked open that have since been done.
4. Record what this round changed in `docs/STATUS.md` under this change, so the next round can count repeats.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
