# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **The choice is remembered in this browser**, in local storage, not in the database. It's applied before the first paint, so a dark page never flashes light on load. Clearing the browser's data returns to light mode.
- **The toggle is a small sun and moon icon button at the right end of the top bar**, beside today's date, with a label for screen readers. It shows on every page, the not-found page included.
- **Dark mode follows the brand skill**: page `#04232E`, black panels and cards, Sea Mist `#CDD8DB` ink, with Sea Green and Marigold lightened when used as text.
- **What's Midnight in light mode becomes Sea Mist in dark mode**: the Won fills and chips, the revenue line and the deals-won bars, with Midnight text on Sea Mist fills, mirroring light mode. Every other stage keeps its exact brand color.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
