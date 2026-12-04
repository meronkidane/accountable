# Plan: dark mode

This plan builds the change described in `intent.md`. `docs/spec.md` already describes dark mode (N3, N7, N8, Q5, the color tokens, the Won swap, charts, motion and words), so the build follows the spec, and this plan says how. Where building it shows the spec needs a correction, the correction is listed under [Spec corrections](#spec-corrections) and made before the change is finished.

No backend file changes. No new dependency: Tailwind 4's theme variables already make every color a CSS custom property, so dark mode is a second set of values for the same variables, and lucide-react, already installed, has the sun and moon icons.

## Files that change

### How dark mode works

- Every color is a token in `frontend/src/styles.css`. Light values stay in `@theme`, exactly as today. A single `html.dark { … }` block, in the same file, gives each token its dark value. Tailwind 4 writes its color utilities as `var(--color-…)`, and Recharts already draws with `var(--color-…)`, so switching the class recolors every screen at once, with no React re-render.
- `html.dark` also sets `color-scheme: dark`, so the date and time boxes, their pickers and the scrollbars go dark too. Light mode leaves `color-scheme` unset, as today.
- An inline script in `frontend/index.html` reads the remembered mode from local storage and adds the `dark` class before anything paints. The toggle changes the class and the stored value.
- The stylesheet moves from an import in `main.tsx` to a `<link>` in `index.html`. In the dev server, a stylesheet imported from JavaScript only arrives after the scripts run, so the first paint would be unstyled white, a flash on every load in dark mode. A `<link>` in the head blocks the first paint until the styles, dark values included, are in.

### Tokens: splitting what `ink` does today

Today `--color-ink` (Midnight) does four jobs: body text, text on the bright brand fills, the Won fill, and the dialog backdrop. In dark mode those jobs need different colors, so each gets its own token. In light mode every new token has exactly the value it replaces, so nothing light changes.

| Token | Light | Dark | Replaces |
|---|---|---|---|
| `page`, `panel`, `ink`, `muted`, `sea-green-text`, `marigold-text`, `late-tint` | Today's values | The spec's dark values | Kept, now with a dark value |
| `grid` | `#E4ECEE` | `#1F3F49` | Kept, now with a dark value |
| `midnight` | `#073B4C` | `#073B4C` | `ink` used as text on Sea Green, Marigold and Coral fills, the current section pill, the Primary button, and the revenue chart's month labels on the Sea Green fill |
| `white` | `#FFFFFF` | `#FFFFFF` | `text-white` and the `#ffffff` and `#fff` literals on Cerulean, Raspberry and the small chips |
| `won-fill` | `#073B4C` | `#CDD8DB` | `bg-ink` on Won chips, Won column header, the revenue line and dot, the deals-won bars |
| `won-ink` | `#CDD8DB` | `#073B4C` | `text-sea-mist` on Won fills |
| `won-soft` | `#839DA5` | `#6E8A92` | `bar-soft`, the current month's deals-won bar |
| `pill` | Today's pill value (`page`) | `#0F3A47` | `var(--color-page)` behind the funnel's percentage pills |
| `quiet-line` | `#CDD8DB` | Chosen in Phase 4 from the brand skill, then added to the spec | `sea-mist` used for link underlines, the funnel's leader lines, the drag slot and scrollbar thumbs |
| `scrim` | Midnight at 40% | Black at 60% | `bg-ink/40` behind dialogs |
| `--shadow-lift`, `--shadow-dialog`, `--shadow-popover`, `--shadow-tooltip` | Today's exact `rgba(7,59,76,…)` shadows | Black, stronger, so they still show on a dark page | The four `shadow-[…]` literals |

`sea-mist` stays as a brand color. Stage fills (`sea-green`, `marigold`, `coral`, `cerulean`, `raspberry`) and the small chip shades (`chip-info`, `chip-alert`) keep one value in both modes, as the spec says.

### Existing files

| File | Change |
|---|---|
| `frontend/index.html` | Inline script that applies the remembered mode, in a `try`, so a browser that refuses storage opens in light mode with no error. `<link rel="stylesheet" href="/src/styles.css">` in the head. |
| `frontend/src/main.tsx` | Drops the `styles.css` import, which now comes from `index.html`. |
| `frontend/src/styles.css` | The token split above, the `html.dark` block with every token's dark value and `color-scheme: dark`, and Sonner's colors mapped to tokens under `html.dark` only, so light messages keep Sonner's own look. `.btn-primary`, `.btn-danger`, `.link`, `.tick` and the funnel use the new tokens. |
| `frontend/src/components/Shell.tsx` | Puts `ThemeToggle` after today's date at the right end of the top bar. The current section pill takes `text-midnight`. |
| `frontend/src/components/Chip.tsx` | `seaGreen`, `marigold`, `coral` tones take `text-midnight`. `info` and `alert` take `text-white` from the token. The `midnight` tone becomes `won`, with `bg-won-fill text-won-ink`. |
| `frontend/src/components/ConfirmDelete.tsx`, `FormDialog.tsx` | `bg-scrim` backdrop and `shadow-dialog`. |
| `frontend/src/components/RecordPicker.tsx` | `shadow-popover`. |
| `frontend/src/components/ConnectionMessage.tsx` | Uses the `white` token. No other change: it's on `chip-alert` in both modes. |
| `frontend/src/crm/StageChip.tsx` | Won uses the `won` chip tone. |
| `frontend/src/crm/Timeline.tsx` | Call, Email and Note icons take `text-midnight`. |
| `frontend/src/crm/board/Column.tsx` | Column headers: New, Qualified and Proposal take `text-midnight`, Won takes `bg-won-fill text-won-ink`. Drag slot uses `quiet-line`. |
| `frontend/src/crm/board/DealCard.tsx` | `shadow-lift` for the lifted card. |
| `frontend/src/crm/charts/stageColors.ts` | Text on bright fills is `var(--color-midnight)`, on Cerulean and Raspberry `var(--color-white)`, and Won is `won-fill` with `won-ink`. |
| `frontend/src/crm/charts/RevenueChart.tsx` | Line, dashed last segment, dot and hover cursor use `won-fill`. The dot's ring uses `panel` instead of `#fff`. Month labels on the Sea Green fill use `midnight`. |
| `frontend/src/crm/charts/DealsWonChart.tsx` | Bars use `won-fill` and `won-soft`. |
| `frontend/src/crm/charts/SalesFunnel.tsx` | Pills use `pill`, leader lines use `quiet-line`. |
| `frontend/src/crm/charts/ChartTooltip.tsx` | `shadow-tooltip`. |
| `frontend/src/crm/pages/Dashboard.tsx` | Scrollbar thumbs use `quiet-line`. |
| `frontend/src/layout.test.ts` | New rule: no color is named outside `styles.css`. See [Proof](#proof). |
| `frontend/src/components/Shell.test.tsx`, `crm/StageChip.test.tsx`, `crm/charts/charts.test.tsx` | Updated where they name the old classes. |
| `e2e/quality.spec.ts` | The every-screen console and keyboard checks also run in dark mode. |
| `docs/spec.md` | The corrections below. |
| `docs/STATUS.md` | What was done, at the end. |

A search for `text-ink`, `bg-ink`, `sea-mist`, `white`, `#` and `rgb` across `frontend/src` at the start of Phase 1 finds any use missed in this table. Each is moved to the right token.

### New files

| File | What it holds |
|---|---|
| `frontend/src/lib/theme.ts` | The storage key and class name, `readMode()`, which returns `light` unless storage says `dark` and never throws, and `applyMode(mode)`, which sets the class and stores the choice, carrying on if storage refuses. |
| `frontend/src/lib/theme.test.ts` | Its unit tests. |
| `frontend/src/components/ThemeToggle.tsx` | The icon button: a moon in light mode, a sun in dark mode, labeled "Switch to dark mode" or "Switch to light mode". It holds the mode in its own state, so nothing else in the app re-renders when it changes. |
| `frontend/src/components/ThemeToggle.test.tsx` | Its unit tests. |
| `frontend/src/theme-script.test.ts` | Runs the inline script from `index.html` in jsdom, so it can't drift from `lib/theme.ts`. |
| `frontend/src/tokens.test.ts` | Reads `styles.css`: every token has a dark value, light values are unchanged, and the text pairs meet the spec's contrast figures in both modes. |
| `e2e/theme.spec.ts` | The end-to-end tests for N7 and N8. |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | The screenshots the intent asks for, at 1440 by 900 with sample data. |

### Spec corrections

- **Architecture:** `frontend/index.html` also links `styles.css`, and `main.tsx` no longer imports it. `lib/` lists `theme.ts`.
- **Color tokens:** add the rows for text on bright fills (Midnight in both modes), the backdrop, shadows and the quiet line, with their dark values and contrast figures, so the table lists every token that exists.
- **Testing table:** dark mode contrast (Q5) is checked by `frontend/src/tokens.test.ts` as well as by eye, and the rule that no color is named outside `styles.css` is enforced by `frontend/src/layout.test.ts`.
- Any contrast figure in the token table that `tokens.test.ts` finds wrong is corrected, and a pair that misses its minimum goes to the project owner before its value is changed.

## Order of work

Each phase ends with `npm run check:quick` passing. Phase 5 ends with `npm run check` passing.

### Phase 1: tokens, with light mode untouched

1. Before changing anything, take full-page screenshots of every screen in light mode at 1440 by 900, with freshly seeded sample data and a fixed date: the dashboard, the three tables, one record page of each kind, the pipeline, a form dialog, a delete dialog, an open picker, a message and the not-found page. Keep them in the scratchpad, not the repo.
2. Split the tokens as in the table above, with light values only, and move every component to them. Replace every color literal and shadow literal with a token.
3. Add the layout rule that no color is named outside `styles.css`, and the light-value half of `tokens.test.ts`.
4. Take the same screenshots again and compare them pixel for pixel with step 1. Any difference is a bug in this phase. The only allowed difference arrives in Phase 3, the toggle.

### Phase 2: remembering the mode, before the first paint

1. `lib/theme.ts` with its unit tests.
2. The inline script in `index.html`, and the stylesheet moved to a `<link>`. `theme-script.test.ts`.
3. Check by hand that setting the stored value to `dark` and reloading puts the `dark` class on `<html>` before React mounts, and that blocking storage opens in light mode with nothing in the console.

### Phase 3: the toggle

1. `ThemeToggle` with its unit tests, using lucide-react's `Moon` and `Sun`.
2. Put it in the shell, after today's date. Update `Shell.test.tsx`.
3. The first end-to-end tests in `e2e/theme.spec.ts`: default, toggle, remembered after a reload, on every page including not-found. At this point dark mode only changes the class, so these test the mechanism, not the colors.

### Phase 4: dark values for everything

1. The `html.dark` block with every token's dark value from the spec, `color-scheme: dark`, the dark shadows and backdrop, and a quiet line value chosen with the brand skill.
2. Sonner's colors mapped to tokens under `html.dark`.
3. The dark half of `tokens.test.ts`: every token has a dark value, and contrast in both modes.
4. Go through every screen, dialog, picker, message, chart tooltip, the drag slot and the date boxes in dark mode in a real browser, at 1440 by 900 and 1280 by 720, with sample data and with an emptied database. Fix anything that stays light or loses contrast.
5. The rest of `e2e/theme.spec.ts`, and the dark-mode pass in `e2e/quality.spec.ts`.

### Phase 5: finish

1. Save the four screenshots in `docs/changes/dark-mode/`.
2. Make the spec corrections, and update `docs/STATUS.md`.
3. `npm run check` passes.
4. The by-hand check in the spec's Testing section, in both modes, then hand over to the project owner.

## Risks

- **Light mode changes by accident.** The token split touches nearly every component, and swapping `ink` for `midnight` or `won-fill` in the wrong place looks identical in light mode but breaks dark mode, while a wrong value breaks light mode. The Phase 1 pixel comparison catches the second, `tokens.test.ts` pins the light values, and the Phase 4 walk-through in dark mode catches the first.
- **Sea Mist text on bright fills.** Anything left on `text-ink` over Sea Green, Marigold or Coral becomes Sea Mist on a bright fill in dark mode, at about 1.3:1. The search at the start of Phase 1 and the walk-through in Phase 4 are the guard, and the end-to-end test checks the current section pill and the New column header.
- **A flash of light on load.** If the stylesheet still arrives through JavaScript, the page paints unstyled before the dark values apply. Moving it to a `<link>` fixes this, and an end-to-end test holds back the app's script and checks the page is already dark.
- **Storage that refuses.** Some browser settings make `localStorage` throw. Unhandled, that's a console error and a blank page, which breaks N5 and Q2. Both the inline script and `lib/theme.ts` catch it, and unit and end-to-end tests cover it.
- **The inline script and `lib/theme.ts` drifting apart.** They share a storage key and a class name but can't share code, because the script must run before any module loads. `theme-script.test.ts` runs the real script against the real constants.
- **Tailwind inlining values.** Tailwind 4 only lets a variable change at runtime if utilities refer to it with `var()`. The theme must stay a plain `@theme`, never `@theme inline`, and opacity modifiers such as `/40` rely on `color-mix()` with the variable. `tokens.test.ts` checks the theme isn't inline, and the end-to-end color checks fail if a value was baked in.
- **Sonner and Radix carrying their own colors.** Sonner has its own light and dark palettes. Mapping its variables to tokens in both modes would change light messages, which the intent forbids, so the mapping applies under `html.dark` only. Radix ships no colors, so dialogs and the picker follow the tokens already.
- **Dragging slows down.** If the mode lived in React context, a switch would re-render all 500 cards. It lives in a class on `<html>` and in the toggle's own state, so no card re-renders. The stress test is unchanged and still has to pass.
- **The spec's contrast figures.** They were worked out by hand. `tokens.test.ts` recomputes them, and a pair that misses goes to the project owner rather than being quietly changed.
- **Open tabs disagree.** A second tab keeps its mode until it's reloaded, as the spec allows. Nothing listens for storage events, which keeps the change small.

## Proof

### Unit tests: frontend (Vitest)

`lib/theme.test.ts`

- With nothing stored, the mode is light.
- With `dark` stored, the mode is dark. Any other stored value reads as light.
- Applying dark adds the class to `<html>` and stores it. Applying light removes the class and stores it.
- When storage throws on read, the mode is light and nothing is thrown. When it throws on write, the class still changes.

`components/ThemeToggle.test.tsx`

- In light mode it's labeled "Switch to dark mode" and shows the moon.
- A click switches to dark: the class is on `<html>`, the label reads "Switch to light mode" and it shows the sun. A second click switches back.
- It works from the keyboard with Enter and Space.
- It starts in dark mode when the page was already dark.

`components/Shell.test.tsx`

- The toggle is in the top bar, after today's date.

`theme-script.test.ts`

- The script in `index.html` uses the same storage key and class name as `lib/theme.ts`.
- Run against stored `dark`, it adds the class. Against nothing or another value, it doesn't.
- Run with storage that throws, it doesn't throw and adds no class.
- `index.html` links `styles.css` in its head, so the styles arrive before the first paint.

`tokens.test.ts`

- Every color token in `@theme` has a value in the `html.dark` block, so a new token can't be added in light mode only.
- The light values are the ones the app had before this change.
- The theme isn't `@theme inline`.
- Text pairs meet their minimums in both modes, using the WCAG formula: Ink and Muted ink on Panel and Page at 4.5:1, Sea Green text and Marigold text on Panel and Page at 4.5:1, Won ink on Won fill, Ink on Late tint and Ink on Pill at 4.5:1, Midnight on Sea Green, Marigold and Coral at 4.5:1, white on the small chip shades at 4.5:1, and the focus ring on Panel and Page at 3:1. The decision 2 exceptions are listed by name and held to their stated figures.

`layout.test.ts`

- No file in `frontend/src` other than `styles.css` names a color: no hex value, no `rgb()`, `rgba()` or `hsl()`, and no Tailwind palette color such as `text-white` that isn't one of the tokens.

`crm/StageChip.test.tsx` and `crm/charts/charts.test.tsx`

- Won chips, the revenue line and the deals-won bars use the Won tokens, and stage labels on bright fills use Midnight.

### Unit tests: backend (pytest)

None change. Dark mode doesn't touch the backend, and the existing tests must still pass.

### End-to-end tests (Playwright Test)

`e2e/theme.spec.ts`

- **Light by default:** a new browser opens in light mode, with the page background `#F0F4F5` and the toggle labeled "Switch to dark mode".
- **The toggle works and is remembered (success criterion 2):** clicking the toggle turns the page background to `#04232E` and the top bar to black, and relabels the toggle. After a reload, and in a new page in the same browser context, it's still dark. Switching back to light is remembered too.
- **No flash on load:** with dark stored and the app's script held back, the page is already dark while `#root` is still empty. The held script is then let through, and the app loads with no console errors.
- **On every page:** the toggle shows on the dashboard, the three tables, a record page of each kind, the pipeline and an unknown address, and works from each.
- **Everything follows the mode:** in dark mode, a form dialog and a delete dialog sit on black panels, a message after a save is black with Sea Mist text, the Won column header and a Won chip are Sea Mist with Midnight text, the revenue line is Sea Mist, the current section pill and the New column header keep Midnight text, and the late card has the dark Late tint.
- **Storage refused:** with `localStorage` set to throw, the app opens in light mode with no console error, the toggle still switches to dark, and a reload returns to light.
- **Keyboard:** the toggle can be reached with Tab, shows the focus ring, and switches with Enter.

`e2e/quality.spec.ts`

- The existing checks for console errors on every screen and keyboard reach with a focus ring run again with dark mode on.

All other specs run unchanged in light mode, which is still the default, and must still pass. Every test keeps failing on any console error or request that leaves the computer, so the inline script can't load anything from outside.

### By hand

- The Phase 1 pixel comparison shows light mode unchanged on every screen apart from the toggle.
- Every screen, dialog, picker, message and chart in dark mode, at 1440 by 900 and 1280 by 720, with sample data and an emptied database, with no errors in the console.
- The four screenshots saved in `docs/changes/dark-mode/` (success criterion 3).
- `npm run check` passes (success criterion 1).
- The project owner uses both modes and has the final say on how dark mode looks.
