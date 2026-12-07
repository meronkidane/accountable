# Plan: Accountable on every screen

This plan builds the change described in `intent.md`. `docs/spec.md` and its area files already describe the finished product: the three layouts and their terms, decision 6 on browsers, decisions 14 and 15, N1 to N3 and N7 to N15, U12, T1, T4, T10, T11, F1, F12 to F14, D4, R7 to R9, A6, H6, H9 to H11, P2, P5 and P9 to P13, S1, C11, Q1, Q3, Q4, Q6 and Q7, plus the layout and touch rules in [architecture](../../specs/architecture.md#frontend) and the tap sizes, safe areas and compact type in [design](../../specs/design.md). The build follows the spec, and this plan says how. If building it shows the spec needs a correction, the correction goes in the same change, before it's finished.

Nothing changes in the backend, the database, the API, the business rules or sign-in itself. No npm or Python package is added: dnd-kit's touch sensor, Radix's dropdown menu and Recharts' tooltips are already installed. The one new download is Playwright's WebKit browser, for the tests.

The work runs in three phases, one per layout, and each phase covers every screen: the compact layout, then the medium layout, then the wide layout and every width between. The responsive change is for the whole app, so no screen waits for another, and at the end of each phase every screen works at that phase's sizes. The files are split into seven parts by what they draw. No file belongs to more than one part, so each part can be built by a different agent. Most parts have work in every phase, because each screen needs all three layouts, and the parts work side by side within a phase. The wide layout is today's layout, so it has to keep working from the first phase, not only the third: `main` still runs the whole suite at 1440 by 900 in every phase.

## Files that change

### What the parts agree on

These are fixed before anyone starts, so the parts can be built side by side without waiting on each other.

- **The widths:** compact below 768px, medium from 768px, wide from 1024px. These are Tailwind 4's own `md` and `lg` breakpoints, named once in `styles.css`. Styles are written compact first, with `md:` and `lg:` adding the medium and wide layouts. No file but `styles.css` and `lib/layout.ts` names a width or calls `matchMedia`, and `layout.test.ts` enforces this.
- **Touch:** `touch:` is a Tailwind variant for `(any-pointer: coarse)`, for 44px tap areas, 48px rows and 16px text in fields. With a mouse, sizes stay as they are today.
- **`lib/layout.ts`:** `useLayout()` returns `"compact" | "medium" | "wide"` and `useTouch()` returns a boolean, both read from the CSS with `matchMedia`. Only `DataTable`'s switch between table and list, the board's stage strip and the charts' labels use them. Everything else changes by CSS alone, so a turn or resize never remounts a form, a dialog or the search box (N15).
- **Room for the bars:** `styles.css` provides `pb-bottom-bar` (the space a page leaves at its foot for the bottom bar and the home bar) and `safe-x`, `safe-top` and `safe-bottom` (padding from `env(safe-area-inset-*)`). The page is centred at up to 1600px wide by `Shell`, so no page sets its own maximum width.
- **`components/MoreMenu.tsx`:** `<MoreMenu label="More" items={[{ label, onSelect, destructive? }]} />`, a Radix dropdown from an ellipsis button with a 44px tap area on touch. The compact lists, the record pages' titles and the timeline's entries all use it.
- **`DataTable`:** each column gains `show?: "medium" | "wide"`, where `"wide"` means the column is left out in the medium layout, following T11. The component gains `listItem: (row) => ReactNode` for the compact list, which `DataTable` wraps with the link, the late tint hook (`rowTone?: (row) => "late" | undefined`) and the More button. The Sort button lists every column with a `header`, shown or not.
- **`FormDialog` and `ConfirmDelete`:** their props don't change. The full-screen compact form, its pinned title and Save bar, and the stacked Delete and Cancel buttons are done inside them, so the forms in `crm/forms/` change only their fields.
- **Fields:** each form sets `type`, `inputMode`, `autoComplete` and `autoCapitalize` on its own inputs, following F13: Email `type="email"`, Phone `type="tel"`, Value and Probability `inputMode="numeric"`, Website `type="url"`, and `autoCapitalize="sentences"` on names, descriptions and notes.
- **Unit tests at a size:** `test-utils.tsx` gains `renderAt(ui, { layout, touch })`, which sets a `matchMedia` stub that `test-setup.ts` installs for every test, defaulting to wide with a mouse, so every existing test keeps today's layout.
- **End-to-end projects:** `main` stays Chrome at 1440 by 900 and runs every spec, as today. Five new projects run the tests tagged `@devices`: `phone-chrome` and `tablet-chrome` (390 by 844 and 768 by 1024, touch on), `phone-webkit` and `tablet-webkit` (the same in WebKit), and `laptop-webkit` (1440 by 900, no touch). `layouts.spec.ts`, `touch.spec.ts` and `problem.spec.ts` tag whole files, and `pipeline.spec.ts` and `search.spec.ts` tag the tests that need touch or a phone. A test that needs touch skips itself where the project has none, through a `needsTouch` fixture. `speed` stays as it is, with its new phone-size timings in Chrome only, because only Chrome can slow its CPU.
- **Touch in tests:** `e2e/helpers.ts` gives `touchHoldAndDrag(page, from, to)`, which sends a touch start, holds it past 250ms, then sends several small moves and a touch end, and `touchSwipe(page, from, to)`, a quick swipe with no hold. Both build the touch events in the page, so they work in Chrome and WebKit alike. It also gives `expectNoSidewaysScroll(page)` and `expectTapTargets(page)`, which checks that everything that can be tapped is at least 44 by 44px.
- **The Wi-Fi option:** `npm run dev:local -- --wifi`. Vite listens on `0.0.0.0` and proxies `/api` and `/auth/v1` to 127.0.0.1, with the host it passes on rewritten to 127.0.0.1. The bundle's `SUPABASE_URL` is the special value `same-origin`, which `lib/auth.ts` turns into the page's own address, so the phone works at any of the addresses printed. The backend and the stand-in still listen on 127.0.0.1 only.

### Part A: The frame, search and the menu (phases 1, 2 and 3)

| File | Change |
|---|---|
| `frontend/index.html` | The viewport becomes `width=device-width, initial-scale=1, viewport-fit=cover`, with no `maximum-scale` and no `user-scalable`. |
| `frontend/src/styles.css` | Names the `md` and `lg` breakpoints. Adds the `touch:` variant, `pb-bottom-bar` and the safe-area utilities. Adds the compact type steps from [design](../../specs/design.md#type) (page title 22/28, summary 20/28, revenue figure 40/48, bottom bar labels 11/14), 16px field text on touch, and the Quiet line scrollbar for the board. Adds no color token. |
| `frontend/src/lib/layout.ts`, `layout.test.ts` (new) | `useLayout()` and `useTouch()`, following each change of the window. |
| `frontend/src/layout.test.ts` | Fails on a width in a media query, an arbitrary breakpoint such as `min-[900px]:` or a `matchMedia` call outside `styles.css` and `lib/layout.ts`. Fails on a control revealed only by hover, such as `opacity-0 group-hover:opacity-100` with no `focus` or touch equivalent. |
| `frontend/src/components/Shell.tsx`, `Shell.test.tsx` | One list of sections drawn as the wide top bar (icons and names), the medium top bar (icons, the current one with its name, every icon named for screen readers) and the compact bottom bar (icon over name, "Orgs" under 360px with "Organizations" as its accessible name), chosen by CSS. In the compact layout the top bar holds the wordmark, the search button and the initials button, and the date moves into the menu. The page is centred at up to 1600px, pads for the safe areas, and leaves room for the bottom bar. Messages from Sonner sit above the bottom bar. |
| `frontend/src/components/Icon.tsx` | The search and close icons the compact top bar and full-screen search need, if the design's own set lacks them. |
| `frontend/src/components/AccountMenu.tsx`, `AccountMenu.test.tsx` | Today's date at the top of the menu in the compact layout. A 44px tap area around the 32px circle on touch. The compact menu is the window's width less 16px either side. |
| `frontend/src/crm/Search.tsx`, `Search.test.tsx` | In the compact layout, a search button that opens the same box and results as a full-screen panel, with the box at the top, the keyboard up and Close beside it. Escape, Close and the device's back gesture close it. The typed text lives above the switch, so a turn keeps it. In the medium layout the box is 200px, and its results stay inside the window. |
| `frontend/src/components/PageHeader.tsx` | The compact title size, and an `actions` slot beside the title for the Add button or a More menu, which stays on the title's line in the compact layout. |
| `frontend/src/test-setup.ts`, `frontend/src/test-utils.tsx` | The `matchMedia` stub and `renderAt`. |
| `e2e/search.spec.ts` | The compact full-screen search, tagged `@devices`: opening, typing, a result, Close, Escape and back, and the text surviving a turn. |
| `e2e/theme.spec.ts` | Choosing the theme from the menu in the compact layout. |

### Part B: Shared dialogs, controls and the sign-in screen (phases 1 and 2)

| File | Change |
|---|---|
| `frontend/src/components/FormDialog.tsx`, `FormDialog.test.tsx` (new) | In the compact layout the dialog fills the screen with no radius, at `100dvh`, with the title and Cancel pinned at the top and Save pinned at the foot, above the keyboard. The field with the focus scrolls into view above the keyboard. In medium and wide it stays a dialog, as today. The switch is CSS alone, so what's typed, its errors and its scroll place survive a turn (F12, F14). |
| `frontend/src/components/ConfirmDelete.tsx`, `ConfirmDelete.test.tsx` (new) | The warning scrolls rather than being cut off. In the compact layout the dialog spans the window less 16px either side, with Delete above Cancel at full width, 16px apart. Cancel has the focus when it opens, in every layout (D4). |
| `frontend/src/components/RecordPicker.tsx`, `RecordPicker.test.tsx` | Opens over the whole screen in the compact layout, with its search box at the top. Its second dialog for adding a record opens over the first and returns to it. |
| `frontend/src/components/MoreMenu.tsx`, `MoreMenu.test.tsx` (new) | The menu agreed above. |
| `frontend/src/components/Field.tsx` | Passes the input attributes through, and gives the label and error the compact spacing. |
| `frontend/src/components/SignIn.tsx`, `SignIn.test.tsx` | The panel is 400px or the window less 16px either side. Email has `type="email"`, `autocomplete="username"`, `autocapitalize="off"` and `spellcheck="false"`, and Password `autocomplete="current-password"`, in a real `<form>`. With the keyboard up the panel moves up, and on a short window the page scrolls (U12). |
| `frontend/src/components/LoadFailed.tsx`, `EmptyState.tsx`, `MissingRecord.tsx`, `ConnectionMessage.tsx` | Compact padding and wrapping only, if the sweep in `layouts.spec.ts` finds them too wide. |

### Part C: Running, the test harness and the checks across every screen (phases 1, 2 and 3)

| File | Change |
|---|---|
| `scripts/dev.mjs` | `--wifi`: refused without `--local`, with C11's words. Finds the computer's IPv4 network addresses, stops with "No Wi-Fi or network connection found." if there are none, passes the option to Vite and prints one address per network with the test account. Its pure parts are exported, so they can be tested without starting anything. |
| `scripts/dev.test.mjs` (new) | See Proof. |
| `frontend/vite.config.ts` | With the Wi-Fi option, listens on `0.0.0.0`, proxies `/auth/v1` to the stand-in as well as `/api` to the backend, rewrites the host to 127.0.0.1, and puts `same-origin` in the bundle as `SUPABASE_URL`. Without it, nothing changes. |
| `frontend/src/lib/auth.ts`, `auth.test.ts` | `same-origin` as `SUPABASE_URL` means the page's own address. |
| `scripts/setup.mjs`, `setup.test.mjs` | `npm test`'s setup fetches Playwright's WebKit the first time, and says it needs an internet connection that once. |
| `scripts/test.mjs` | Runs the five device projects with `main`, then `speed` last and alone, and names each in the summary. |
| `scripts/test-plan.mjs`, `test-plan.test.mjs` | Allows for WebKit's memory when choosing the number of workers. |
| `playwright.config.ts` | The five device projects agreed above, with WebKit from Playwright and Chrome as installed. |
| `e2e/fixtures.ts` | `needsTouch`, and the console and outside-request checks in every project. |
| `e2e/helpers.ts` | The touch, sideways-scroll and tap-size helpers agreed above. |
| `e2e/layouts.spec.ts` (new) | Every screen, the sign-in screen, the not-found page, a form, a delete dialog, the menu and search, in light and dark, with no sideways scroll and no tap target under 44px, plus each layout's own checks listed under Proof. Phase 1 adds the compact sizes in Q6 (320 by 568 and 390 by 844), phase 2 the medium sizes (844 by 390 and 768 by 1024), and phase 3 the wide sizes (1024 by 768 to 2560 by 1440), the window resized from 2560px to 320px in steps with no broken layout, and a resize across all three layouts keeping the address's search, filter and sort and what's typed (N15). |
| `e2e/touch.spec.ts` (new) | Phase 1, on a phone: by touch, add, find, sort, edit and delete an organization, a contact and a deal, filter contacts by status, log, edit and delete an activity, and tick a follow-up done on the dashboard. Phase 2 runs the same on the tablet projects. |
| `e2e/problem.spec.ts` | Tagged `@devices`, so the five answers are proved within a few taps on a phone as well as two clicks on a laptop (H9). |
| `e2e/quality.spec.ts` | Runs in WebKit too. The bottom bar, each card's menu and the More menus reachable by keyboard with a visible focus ring (Q3). No console errors in any project (Q2). |
| `e2e/stress.spec.ts` | At phone size with the CPU slowed fourfold: a list opening in under 2 seconds, a search keystroke within 200ms, swiping between stages and a touch drag at 500 deals staying smooth (Q1). |
| `.claude/agents/ui-check.md` | Checks at phone (390 by 844), tablet (768 by 1024) and laptop sizes, with touch for the first two, and saves screenshots under the new sizes. |

### Part D: Records, forms and activities (phases 1, 2 and 3)

| File | Change |
|---|---|
| `frontend/src/components/DataTable.tsx`, `DataTable.test.tsx` | The compact list from `listItem`, with each item a link, the More button and the late tint. The Sort button and its menu, marking the current column and direction. Columns left out in the medium layout. Paging as Previous, the page number and Next under the list. 48px rows and 44px Edit and Delete on touch. Search, sort, filter and page stay in the address, read by both the table and the list (T4, T10, T11). |
| `frontend/src/crm/pages/Organizations.tsx`, `Contacts.tsx`, `Deals.tsx` and their tests | Each page's `listItem` and `show` settings, following T10 and T11. On Contacts the status filter wraps onto a second line. On Deals a late item has the Late chip and tint. |
| `frontend/src/crm/RecordLayout.tsx` | One column in the compact layout (details, then linked records, then the timeline), the medium arrangement, Edit and Delete in a More menu beside the title in the compact layout, and the floating Log activity button for contacts and deals (R7, R8). |
| `frontend/src/crm/pages/Organization.tsx`, `Contact.tsx`, `Deal.tsx` and their tests | Phone numbers as `tel:` links and email addresses as `mailto:` links in every layout (R9). Their part in the layouts above. |
| `frontend/src/crm/Timeline.tsx`, `Timeline.test.tsx` | Entries span the width in the compact layout, with Edit and Delete in a More menu at the top right. The tick, Edit and Delete always showing, never only on hover, with 44px tap areas on touch (A6). |
| `frontend/src/crm/forms/OrganizationForm.tsx`, `ContactForm.tsx`, `DealForm.tsx`, `ActivityForm.tsx` | One column in the compact layout, and each field's keyboard (F13). |
| `frontend/src/crm/forms/forms.test.tsx`, `DealForm.test.tsx` | The field attributes, and a form keeping what's typed when the layout changes. |
| `e2e/records.spec.ts`, `e2e/activities.spec.ts` | The compact lists, the Sort menu, the medium columns, the More menus, `tel:` and `mailto:`, the floating Log activity button, and a form turned partway through, tagged `@devices` where they need a phone. |

### Part E: The pipeline (phases 1, 2 and 3)

| File | Change |
|---|---|
| `frontend/src/crm/board/Board.tsx`, `Board.test.tsx` | The pointer sensor becomes dnd-kit's mouse sensor (a 6px move) and touch sensor (a 250ms hold within 5px), so a swipe or scroll is never a drag. While a card is held near the board's edge, the board scrolls toward the next stage, with snapping off until the drop. One `MoveMenu` for the whole board, opened at the card whose button was pressed. The compact board with CSS scroll snapping, the stage strip following the scroll, and the column in view kept across a turn. The board's totals and the column headers stay in view (P12, P13). |
| `frontend/src/crm/board/Column.tsx` | Each column the window's width less 40px in the compact layout, at least 240px in the medium layout and at least 200px in the wide layout. The header stays put while the cards scroll. |
| `frontend/src/crm/board/DealCard.tsx` | The menu button at the top right, beside the value, labelled "Move deal", with a 44px tap area on touch. Text can't be selected while the card is held. Stays memoized, with the button inside it. |
| `frontend/src/crm/board/StageStrip.tsx`, `StageStrip.test.tsx` (new) | The six stage names as chips, the current one a pill in its stage color. Tapping a name scrolls that column into view, and the strip keeps the current name in view. |
| `frontend/src/crm/board/MoveMenu.tsx`, `MoveMenu.test.tsx` (new) | Move to each of the other five stages, each with its color swatch, then Move up and Move down, left out at the top and bottom. Works by mouse, touch and keyboard (P10). |
| `frontend/src/crm/deals.ts`, `deals.test.ts` | The `before_deal_id` for Move up, Move down and Move to, so the menu uses the same move as a drop, with its instant update and rollback. |
| `frontend/src/crm/pages/Pipeline.tsx`, `Pipeline.test.tsx` | The totals under the title on one line, wrapping to two, and the strip above the board in the compact layout. |
| `e2e/pipeline.spec.ts` | Dragging by touch within a column and to another stage by the screen's edge, swipes and scrolls that move nothing, a tap that opens the deal, the card's menu by touch and keyboard, the compact stage strip, and a move that survives a refresh with the totals changing at once. The touch tests are tagged `@devices`. |

### Part F: The dashboard (phases 1, 2 and 3)

| File | Change |
|---|---|
| `frontend/src/crm/pages/Dashboard.tsx`, `Dashboard.test.tsx` | The compact order in H10, with the revenue figure in its own panel, the other three figures as rows in one panel, and Follow-ups showing the first 5 and a "Show all 16 follow-ups" button. The medium arrangement. The wide layout as today, with the right column at 320px from 1024 to 1279px, and the page stopping at 1600px. Follow-ups and Recent activity scroll by themselves only in the medium and wide layouts. |
| `frontend/src/crm/charts/RevenueChart.tsx`, `DealsWonChart.tsx` | Drawn again for the space: every third month labelled plus the current one, three or four money ticks, and the line chart 200px tall in the compact layout. Tooltips on a tap, kept until a tap elsewhere. |
| `frontend/src/crm/charts/SalesFunnel.tsx` | Spans the panel, with values in a 96px column, and a stage name that doesn't fit its segment set to its left in ink. |
| `frontend/src/crm/charts/PipelineBand.tsx`, `PipelineBand.test.tsx` | In the compact layout, one 24px bar with a list under it of each stage's swatch, name, value and count, linking to the Pipeline. |
| `frontend/src/crm/charts/ChartTooltip.tsx` | Kept inside the window. |
| `frontend/src/crm/charts/geometry.ts`, `geometry.test.ts` | Which months and money ticks are labelled at each width. |
| `frontend/src/crm/charts/charts.test.tsx` | The labels at each layout, and a tap showing and hiding a tooltip. |
| `e2e/dashboard.spec.ts` | The compact order, Show all follow-ups, a tooltip on a tap, and the wide layout still fitting 1440 by 900 with no page scroll. |

### Part G: Docs (last)

| File | Change |
|---|---|
| `docs/STATUS.md` | This change's progress, and the run instructions C11 asks for: trying a change on a phone with `npm run dev:local -- --wifi`, allowing Node through the firewall, and opening the deployed app on a phone. "Not yet proven" now names Firefox and Edge as checked by hand, not only Chrome. |
| `docs/TECH_STACK.md` | The end-to-end tests run in Chrome and Playwright's WebKit. |
| `docs/changes/responsive/*.png` (new) | Screenshots of every section at phone, tablet and laptop size, in both modes, as [the chosen design](../../specs/design.md#chosen-design) says. |
| `docs/spec.md` and `docs/specs/*.md` | Any correction the build shows is needed, for example `same-origin` for `SUPABASE_URL` in [running](../../specs/running.md), the new files in [the folder layout](../../specs/architecture.md), `MoreMenu`, `FormDialog.test.tsx` and `ConfirmDelete.test.tsx` in the testing table, and the device projects. Every list and table the change touches is checked against the code. |

## Order of work

Each phase ends with `npm run check` passing before the next one starts.

### Before any code

Screenshot every screen, both dialogs, the picker, the menu, search results and a message at 1440 by 900 and 1280 by 720, in light and dark mode, with the sample data seeded for a fixed date. These are the record that the laptop still looks as it did (criterion 7). After each phase, the same screenshots are taken again and compared pixel for pixel. A difference is either fixed or written down with its reason.

### Phase 1: the compact layout, on every screen

Phones are where Accountable is weakest today, and touch matters most there, so the compact layout and everything touch needs come first, for the whole app at once.

1. **A, first:** the breakpoints, the `touch:` variant and the utilities in `styles.css`, `lib/layout.ts`, `renderAt`, and the rules in `layout.test.ts`. Everything else builds on these, so they land before the other parts start their screens.
2. **C, at the same time:** the five device projects, WebKit in the setup, `needsTouch` and the touch helpers, tried in both browsers, then the Wi-Fi option and its tests, so a real phone can be used from here on.
3. **E, as soon as the Wi-Fi option works:** the touch sensors and the board's edge scrolling, tried in WebKit and on a real iPhone before anything else is built on them, because this is the riskiest step.
4. **All parts side by side**, each for the compact layout and touch:
   - **A:** the viewport, the safe areas, the compact top bar and the bottom bar, the full-screen search, and the menu with the date.
   - **B:** the full-screen `FormDialog`, the stacked `ConfirmDelete`, the full-screen `RecordPicker`, `MoreMenu`, and the sign-in screen.
   - **D:** `DataTable`'s list and Sort menu, each table page's list item, the one-column record pages with their More menu and floating Log activity button, `tel:` and `mailto:`, the compact timeline, and each field's keyboard.
   - **E:** `MoveMenu` and its moves, `StageStrip`, the compact board with snapping, and the column width.
   - **F:** the compact order with Show all follow-ups, the compact chart labels, tooltips on a tap, and the compact pipeline band.
5. **Tests:** each part's unit tests and the compact parts of its own end-to-end spec. **C** adds the compact sizes to `layouts.spec.ts`, writes `touch.spec.ts` for every action on a phone, and runs `problem.spec.ts` and `quality.spec.ts` on the phone projects and the phone timings in `stress.spec.ts`.
6. **By hand:** `npm run dev:local -- --wifi` on a real iPhone and Android phone: sign in, then every section and every action by touch, turning the phone partway through a form.

### Phase 2: the medium layout, on every screen

1. **All parts side by side**, each for the medium layout:
   - **A:** the medium top bar with icons and the current section's name, the 200px search box, and results kept inside the window.
   - **B:** forms in one column when the dialog is narrower than two would need, and the dialogs at tablet sizes.
   - **D:** the columns each table leaves out (T11), and the medium record page, with the timeline under the details and the linked records.
   - **E:** several columns at least 240px wide, with the board scrolling sideways and the totals and headers kept in view.
   - **F:** the medium dashboard, with Follow-ups and Recent activity side by side at 360px, and the funnel's 96px value column.
2. **Tests:** each part's medium unit tests and end-to-end checks. **C** adds the medium sizes to `layouts.spec.ts` and runs `touch.spec.ts` on the tablet projects.
3. **By hand:** `npm run dev:local -- --wifi` on a tablet held both ways, and on a phone on its side, which is medium.

### Phase 3: the wide layout, and every width between

1. **All parts side by side**, each for the wide layout:
   - **A:** the search box narrowing to 200px from 1024 to 1279px, the page stopping at 1600px and sitting in the middle, and 44px tap areas on touch-screen laptops.
   - **D:** every column back in the tables, and the two-column record pages as today.
   - **E:** the six columns sharing the width down to 200px each, then the board scrolling sideways.
   - **F:** the right column at 320px from 1024 to 1279px, and the dashboard still fitting 1440 by 900 with no page scroll.
2. **Tests:** **C** adds the wide sizes to `layouts.spec.ts`, the resize from 2560px to 320px on every screen, a resize across all three layouts partway through a form, a search and a filtered, sorted list, and runs the tagged tests on `laptop-webkit`.
3. **The laptop compared:** the screenshots from before any code, taken again and compared pixel for pixel. Then Firefox and Edge by hand, at laptop size and with a window dragged narrow.

### Finish

1. **G:** `docs/STATUS.md`, `docs/TECH_STACK.md`, the screenshots and the spec corrections.
2. `npm run check`, then the laptop screenshots compared once more.
3. The agent uses every section and every action in a real browser at phone, tablet and laptop size, in light and dark mode, with touch on for the first two, on `npm run dev:local`, with sample data and an emptied database, and no console errors (criterion 10). Then the ui-check subagent, at the same three sizes.
4. The project owner tries it on a real iPhone, a real Android phone and a tablet, first through `npm run dev:local -- --wifi`, then on the deployed app, signing in and out and turning the device (criteria 8 and 9), and has the final say.
5. Review with the reviewer subagent, fix what it finds, then follow `docs/IMPROVE.md` before the merge.

## Risks

1. **The laptop looks different afterwards.** Rewriting the styles compact first means every wide-layout value moves behind `lg:`, and a missed one changes a screen people already use. The pixel comparison before and after each phase catches it, and `main` still runs the whole suite at 1440 by 900.
2. **The pointer sensor turns swipes into drags.** dnd-kit's pointer sensor handles touch as well as the mouse, so with a 6px distance any swipe across a card would pick it up. It's replaced by the mouse and touch sensors, and the tests swipe and scroll across the board and check nothing moved.
3. **Touch dragging and scrolling fight on iOS.** A card can't use `touch-action: none`, because then the board couldn't scroll. Without it, Safari may scroll the page under a held card, because it ignores a passive listener's `preventDefault`. The board stops `touchmove` with a non-passive listener only while a card is held. WebKit in Playwright isn't iOS (decision 15), so this is tried on a real iPhone early in phase 1, before the rest of the compact board is built on it.
4. **Scroll snapping fights the drag.** The compact board snaps to a column, and dragging to the edge scrolls it, so snapping is turned off while a card is held and back on after the drop.
5. **Turning the device loses what was typed.** Any component chosen with `useLayout()` remounts when the layout changes. Only the table and list switch, the stage strip and the chart labels may use it, and the table and list read the same state from the address. `layouts.spec.ts` resizes the window partway through a form, a search and a filtered, sorted list.
6. **The keyboard covers Save.** iOS Safari doesn't shrink the page when the keyboard opens, so a Save bar at the bottom can end up hidden behind it. The form uses `100dvh` and the visual viewport to keep Save and the focused field in view. Playwright can't show the keyboard, so this is checked on a real iPhone and Android phone.
7. **Touch is hard to drive from Playwright.** Its touchscreen only taps. The helpers build touch events in the page, which dnd-kit's touch sensor accepts. They're tried in both browsers in phase 1, before any test depends on them.
8. **The suite gets much slower.** Five more projects, two of them WebKit, could double the end-to-end time. Only tests tagged `@devices` run in them, the full sweep at every size runs once in `main` and once in `laptop-webkit`, and `test-plan.mjs` allows for WebKit's memory. The time is measured after phase 1, and if it's over about four minutes on 10 cores, the sweep is cut back before more is added.
9. **WebKit needs a download.** The first `npm test` fetches WebKit, which needs an internet connection that once. CI runs `npm run check:quick`, which has no end-to-end tests, so it doesn't need WebKit.
10. **The Wi-Fi option puts the app on the network.** It runs only with `--local`, so only sample data and the stand-in's test account are reachable, and the backend and the stand-in stay on 127.0.0.1 behind Vite. `npm run dev -- --wifi` refuses. `dev.test.mjs` proves both, and that without the option nothing listens beyond 127.0.0.1.
11. **A computer on several networks.** If the bundle held one address as `SUPABASE_URL`, a phone that opened another would fail to sign in. `same-origin` makes the sign-in follow whichever address the phone opened. It's a change to the spec's wording in [running](../../specs/running.md), made in this change.
12. **Laptops with touch screens.** `(any-pointer: coarse)` is true on a touch-screen laptop, so it gets 44px tap areas and 16px fields. That's what N14 asks for, but such a laptop won't look exactly like the mockup. Laptops without touch screens are unchanged.
13. **Recharts tooltips by tap.** Recharts 3's tooltip follows the pointer, and a tap may show it only until the next touch. Check the current docs for a click trigger and for keeping it in view before building it, as the spec asks for the newer libraries.
14. **Hover-only controls hidden somewhere.** Anything revealed only on hover is missing on a phone. `layout.test.ts` looks for the usual patterns, and the walk-through by touch looks for the rest.
15. **Phase 1 is the biggest.** Every part works at once, on every screen, and the shared pieces, `styles.css`, `lib/layout.ts`, `MoreMenu` and `FormDialog`, are still being built while the screens use them. The agreements fix their props before anyone starts, A's utilities land before the screens begin, and the other parts test against the agreed props with `renderAt` until the real components arrive. Phases 2 and 3 are smaller, because the compact-first styles leave mostly the `md:` and `lg:` additions.
16. **Medium and wide wait their turn on new screens.** A screen built compact first in phase 1 could look wrong at tablet size until phase 2. The wide layout can't wait, because people use it today, so `main` runs the whole suite at 1440 by 900 in every phase and the pixel comparison runs after each one. The medium layout may be rough between phases, which is acceptable because nothing is merged until all three are done.
17. **The spec was written ahead of the code.** It already describes the finished product, so whatever the build learns, such as `same-origin`, goes back into the spec in this change, and the reviewer checks each list and table against the code.

## Proof

Every test below runs in `npm test`, needs nothing in `.env`, and never reaches Supabase or the internet, apart from fetching WebKit the first time.

### Frontend and script unit tests (Vitest)

- `lib/layout.test.ts`: each width gives the right layout at 767, 768, 1023 and 1024px; a change of the window updates `useLayout()`; `useTouch()` follows `(any-pointer: coarse)`.
- `layout.test.ts`: no width or `matchMedia` outside `styles.css` and `lib/layout.ts`; no control revealed only by hover.
- `components/Shell.test.tsx`: one list of sections in both bars; the current section marked in each; "Orgs" with "Organizations" as its name; the date in the top bar except in the compact layout; the search slot and the menu in every layout, on the not-found page too.
- `components/AccountMenu.test.tsx`: today's date at the top in the compact layout and not in the others.
- `crm/Search.test.tsx`: the compact search button opens the full-screen panel with the box focused; Close and Escape close it; the text typed survives a change of layout; N9 to N11 still hold.
- `components/FormDialog.test.tsx`: Save and Cancel present in every layout; what's typed and the errors survive a change of layout; one save however fast Save is pressed.
- `components/ConfirmDelete.test.tsx`: Cancel has the focus when it opens, in every layout; Delete comes before Cancel in the compact layout; a long warning is all there.
- `components/RecordPicker.test.tsx`: the picker and its second dialog in the compact layout, returning to the first.
- `components/MoreMenu.test.tsx`: its items by mouse and keyboard, Escape closing it, a destructive item marked.
- `components/SignIn.test.tsx`: the Email and Password attributes in U12, inside a `<form>`.
- `components/DataTable.test.tsx`: the compact list shows each item and opens the record on a tap; the Sort menu lists every column, the hidden ones included, marks the current one and reverses it on a second choice; search still matches a column the medium table leaves out; a sort on a hidden column stays in force; the list and the table read the same search, sort and page from the address.
- `crm/pages/Organizations.test.tsx`, `Contacts.test.tsx`, `Deals.test.tsx`: each list item's fields from T10, each medium table's columns from T11, a late deal's chip and tint, the status filter in the compact layout.
- `crm/pages/Organization.test.tsx`, `Contact.test.tsx`, `Deal.test.tsx`: `tel:` and `mailto:` links; Edit and Delete in the More menu in the compact layout; Log activity at the foot for contacts and deals, and Add contact and Add deal in the details for organizations.
- `crm/Timeline.test.tsx`: Edit, Delete and the tick always showing; the More menu in the compact layout; no menu on stage-change entries.
- `crm/forms/forms.test.tsx`, `DealForm.test.tsx`: each field's type, input mode and capitals from F13.
- `crm/board/Board.test.tsx`: the mouse and touch sensors' settings; one move menu for the board; the stage strip in the compact layout only.
- `crm/board/MoveMenu.test.tsx`: the five other stages with their swatches; Move up left out for the top card and Move down for the bottom one; each item sends the move the board sends for a drop.
- `crm/board/StageStrip.test.tsx`: the current stage marked; a tap scrolls its column into view.
- `crm/deals.test.ts`: the `before_deal_id` for Move up, Move down and Move to, at the top, in the middle and at the bottom of a column, and into an empty one.
- `crm/pages/Pipeline.test.tsx`: the board totals and the strip in the compact layout.
- `crm/pages/Dashboard.test.tsx`: the compact order in H10; the first 5 follow-ups, overdue first, and Show all showing the rest in place; every figure keeping its link; nothing left out in any layout.
- `crm/charts/charts.test.tsx`, `geometry.test.ts`, `PipelineBand.test.tsx`: every third month and the current one labelled in the compact and medium layouts; three or four money ticks; a tap shows a tooltip and a tap elsewhere hides it; the funnel's names that don't fit sit outside; the compact band's list names every stage beside its color.
- `lib/auth.test.ts`: `same-origin` signs in at the page's own address.
- `scripts/dev.test.mjs` (new): `--wifi` without `--local` refuses with C11's words; with no network address it stops with "No Wi-Fi or network connection found."; it prints one address per IPv4 network and leaves out loopback and IPv6 link-local addresses; without `--wifi`, Vite's host stays 127.0.0.1.
- `scripts/setup.test.mjs`: WebKit is fetched only when it's missing.
- `scripts/test-plan.test.mjs`: the worker count allows for WebKit.
- The existing unit tests all pass unchanged, rendering wide with a mouse by default.

### Backend unit tests (pytest)

No backend code changes, so the backend tests pass unchanged.

### End-to-end tests (Playwright)

- `layouts.spec.ts`, at every size in Q6, in light and dark mode, in `main` and `laptop-webkit`: every screen, the sign-in screen, the not-found page, a form, a delete dialog, the menu and search, with no page wider than the window, nothing under 44px on touch, and no element overflowing its panel (Q6, Q7, N3). A window resized from 2560px to 320px in steps on each screen, with no broken layout at any step (criterion 2). The navigation in each layout (N13). The page stopping at 1600px (N3). On the device projects: the compact lists and the medium columns (T10, T11), forms filling the screen with Save in view (F12), Delete above Cancel (D4), the record pages' order and the floating Log activity button (R7, R8), the timeline (A6), the compact dashboard (H10), the stage strip and the board scrolling alone (P12, P13), and the sign-in screen (U12). A resize partway through a form, a search and a filtered, sorted list keeps all of them (N15, F14, criterion 6).
- `touch.spec.ts`, on the phone projects in Chrome and WebKit: by touch only, add, find, sort, edit and delete an organization, a contact and a deal, filter contacts by status, log, edit and delete an activity, and tick a follow-up done (criterion 3).
- `pipeline.spec.ts`: by touch on a phone, holding and dragging a card within its column and to another stage by the screen's edge, both surviving a refresh, with the totals changing at once; swiping and scrolling up, down and sideways moving no card; a tap opening the deal; the card's menu moving to another stage and up and down, by touch and by keyboard (P2, P10, P11, criterion 4). The existing mouse tests pass unchanged.
- `problem.spec.ts`: the five answers within two clicks on a laptop and a few taps on a phone, in both browsers (H9, criterion 5).
- `records.spec.ts`, `activities.spec.ts`: the compact lists and Sort menu, the medium columns, the More menus, `tel:` and `mailto:`, and the floating Log activity button.
- `search.spec.ts`: the compact full-screen search by touch, Close, Escape and back, and the text kept across a turn.
- `dashboard.spec.ts`: the compact order, Show all follow-ups, a tooltip on a tap, and the wide layout still fitting 1440 by 900.
- `theme.spec.ts`: the theme from the menu in the compact layout.
- `quality.spec.ts`: no console errors in any project, and the bottom bar, the More menus and the card's menu reachable by keyboard with a visible focus ring (Q2, Q3).
- `stress.spec.ts`: at phone size with the CPU slowed fourfold, a list opening in under 2 seconds, a search keystroke within 200ms, and swiping and a touch drag at 500 deals staying smooth (Q1).
- Every existing end-to-end test passes in `main` at 1440 by 900 (criterion 7).

### Against the success criteria

| Criterion | Proved by |
|---|---|
| 1. Every screen at every size, in both modes | `layouts.spec.ts`, then by eye at each size in Q6 |
| 2. Resizing from 2560px to 320px | `layouts.spec.ts`'s resize, then by hand |
| 3. Every action by touch on a phone | `touch.spec.ts` in Chrome and WebKit, then on real phones |
| 4. Moving a deal by touch and from its menu, and swipes moving nothing | `pipeline.spec.ts`, `MoveMenu.test.tsx`, `deals.test.ts`, then on real phones |
| 5. Someone new finds the five answers on a phone | `problem.spec.ts` at phone size, then the project owner by hand (decision 7) |
| 6. Turning partway through a form keeps everything | `layouts.spec.ts`'s resize, `FormDialog.test.tsx`, `forms.test.tsx`, then on real phones |
| 7. The laptop as good as before | `main` at 1440 by 900, the pixel comparison, ui-check |
| 8. The Wi-Fi option, and nothing reachable without it | `dev.test.mjs`, then by hand from a phone |
| 9. Signing in on a phone and tablet on the deployed app | By hand on Render |
| 10. The agent's walk-through, then the project owner's | By hand, in the Finish steps above |
