# Visual design

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

The brand skill is the source for all of this, and it takes priority over any general design guidance. Accountable has a light mode and a dark mode, and three layouts, compact, medium and wide, picked by the width of the window. The theme follows the device by default, and the chosen design shows light mode in the wide layout. On a phone it should feel made for a phone, not like a shrunken desktop page, and on a laptop it looks as it always has.

## Color tokens

Each token has a light and a dark value, and the mode picks which one applies. Every color in the app comes from these tokens, with no colors set anywhere else. Contrast figures are for text on the token's own surfaces in that mode. Body text must reach 4.5:1 in both modes, apart from the exceptions in decision 2.

| Token | Light mode | Dark mode | Use |
|---|---|---|---|
| Page | `#F0F4F5` | `#04232E` | Page background, row hover, the top bar's search box and initials button |
| Panel | `#FFFFFF` | `#000000` | Panels, cards, the top bar, the bottom bar, dialogs and full-screen forms, messages, chart tooltips, the search results and full-screen search, the menus, the sign-in panel |
| Ink | `#073B4C` Midnight | `#CDD8DB` Sea Mist (14.44:1 on Panel, 11.24:1 on Page) | All body text and headings |
| Muted ink | `#4A6B76` (5.74:1 on Panel, 5.19:1 on Page) | `#86A0A8` (7.61:1 on Panel, 5.92:1 on Page) | Secondary text |
| Primary | `#06D6A0` Sea Green, Midnight text | Same | Main buttons, the current section in either bar, the current theme in the menu, the floating Log activity button |
| Sea Green text | `#047A5B` (5.33:1 on Panel, 4.81:1 on Page) | `#5EE6C0` (13.56:1 on Panel, 10.55:1 on Page) | If Sea Green is ever needed as text |
| Marigold text | `#866522` (5.39:1 on Panel, 4.86:1 on Page) | `#FFD27A` (14.75:1 on Panel, 11.48:1 on Page) | If Marigold is ever needed as text |
| Information | `#118AB2` Cerulean, white text | Same (5.30:1 on Panel, 4.13:1 on Page as a focus ring) | Focus rings, stage-change entries, charts |
| Alert | `#EF476F` Raspberry, white text | Same | Delete buttons, charts |
| Small chip, Information | `#107FA4`, white text (4.57:1) | Same | Negotiation chips |
| Small chip, Alert | `#D23E62`, white text (4.56:1) | Same (4.61:1 on Panel as text) | Late, Overdue and Lost chips, and as text for errors under a form field or the Sign in button, on Panel (4.56:1 in light mode) |
| Late tint | `#FDECF1` (Midnight text 10.61:1) | `#3A1421` (Sea Mist text 11.09:1) | Late cards |
| Won fill | `#073B4C` Midnight, Sea Mist text (8.30:1) | `#CDD8DB` Sea Mist, Midnight text (8.30:1) | Won chips and fills, revenue line, deals-won bars |
| Won, this month | `#839DA5` | `#6E8A92` (5.71:1 on Panel) | The deals-won bar for the current month |
| Grid line | `#E4ECEE` | `#1F3F49` | Chart grid lines |
| Pill | `#F0F4F5`, the same as Page | `#0F3A47` (Sea Mist text 8.41:1) | The funnel's percentage pills |
| Text on bright fills | `#073B4C` Midnight (Sea Green 6.40:1, Marigold 7.46:1, Coral 5.13:1) | Same | Text on Sea Green, Marigold and Coral: chips, column headers, the current section, Primary buttons, the pipeline band, the funnel, and the revenue chart's labels on its fill |
| White | `#FFFFFF` | Same | Text on Cerulean, Raspberry and the small chip shades |
| Quiet line | `#CDD8DB` Sea Mist (1.45:1 on Panel) | `#2E5562` (2.59:1 on Panel, 2.02:1 on Page) | Link underlines, the funnel's leader lines, the drag slot, scrollbar thumbs and the board's sideways scrollbar. Never text |
| Backdrop | Midnight at 40% | Black at 60% | Behind dialogs |
| Shadows | Midnight at 18% to 24% | Black at 55% to 70% | The lifted card, dialogs, the record picker, the search results, the menus, the bottom bar, the floating Log activity button and chart tooltips |

Light mode keeps every value it had before dark mode was added. Sign-in, search, the menu and the compact and medium layouts use only these tokens and add none.

## Stage, chip and chart colors

| Stage | Fill | Text on it |
|---|---|---|
| New | Sea Green `#06D6A0` | Midnight |
| Qualified | Marigold `#FFC145` | Midnight |
| Proposal | Coral `#F78C6B` | Midnight |
| Negotiation | Cerulean `#118AB2` | White |
| Won | Light mode: Midnight `#073B4C`. Dark mode: Sea Mist `#CDD8DB`. | Light mode: Sea Mist. Dark mode: Midnight. |
| Lost | Raspberry `#EF476F` | White |

A stage keeps its color everywhere, and in both modes, apart from Won, which swaps Midnight and Sea Mist so it stays visible on a dark page. Negotiation and Lost chips use the small chip shades above, and larger fills, such as the pipeline band, the funnel and the pipeline's column headers, use the colors in this table. Other sets of three follow the brand's trio:

| Set | Sea Green | Marigold | Coral |
|---|---|---|---|
| Contact status | Customer | Qualified | Lead |
| Activity type | Call | Email | Note |

Stage-change entries use Cerulean, which marks them as information.

## Type

The fonts are bundled through Fontsource, so the app needs no internet connection to show them.

| Use | Font | Size and line height | Weight |
|---|---|---|---|
| Page title | Instrument Sans | 28/36 | 600 |
| Section heading | Instrument Sans | 16/24 | 600 |
| Body, table text | Instrument Sans | 14/20 | 400 |
| Label, chip | Instrument Sans | 13/18 | 600 |
| Dashboard summary line | Instrument Serif | 22/30 | 400 |
| Revenue won figure | JetBrains Mono | 52/60 | 500 |
| Other headline figures, column totals | JetBrains Mono | 24/30 | 500 |
| Board totals | JetBrains Mono | 20/26 | 500 |
| Card value | JetBrains Mono | 19/26 | 500 |
| Money, counts, dates in tables | JetBrains Mono | 13/20 | 400 |
| Probability and date on cards | JetBrains Mono | 12/18 | 400 |
| Chart axis | JetBrains Mono | 12/16 | 400 |

Numbers are always in JetBrains Mono, so columns of figures line up. Instrument Serif appears in one place only: the dashboard's summary line.

In the compact layout a few sizes step down, and everything else stays as above:

| Use | Compact size and line height |
|---|---|
| Page title | 22/28 |
| Dashboard summary line | 20/28 |
| Revenue won figure | 40/48 |
| Bottom bar labels | Instrument Sans 11/14, weight 600 |

On a touch screen, in any layout, text in fields is 16px, so tapping a field never makes the phone zoom in. Text is sized in `rem`, so a larger text setting in the browser or the phone scales all of it.

## Shapes

- Panels have a 16px radius, cards 10px, inputs and buttons 8px, and chips are fully round.
- Popups, the record pickers, the top bar's search results and the account menu, use the 10px card radius.
- The search results panel grows to fit all its results, up to 15 and their 3 group headings, and scrolls only when the window is too short to show them.
- Panels are white on the page background in light mode and black in dark mode, with no outline and no shadow.
- There are no gradient fills, and no borders on one edge of a panel. There's no line across the top of the page.
- Late cards are marked by the chip and tint, never a colored edge.
- Pipeline columns are headed by a solid block in the stage color, never a colored bar or edge.
- Labels are in sentence case, not capitals. No text runs joined with middle dots, and no arrows added to link text.
- The bottom bar floats like the top bar: a rounded panel with the panel radius and space around it, so there's no line across the foot of the page either.
- Full-screen forms, search and pickers in the compact layout fill the screen with no radius, their title bar and Save bar in the panel color with no dividing line, separated from the fields by space.

## Tap sizes and safe areas

- On a touch screen of any size, anything that can be tapped has a tap area of at least 44 by 44px. Where the drawn control is smaller, such as the 32px initials circle, a chip or an icon button, the tap area extends around it, and neighboring tap areas never overlap.
- A link inside a line of text, such as a name in a sentence, keeps its size, as WCAG's target size rule allows. A link on a line of its own inside a row, such as a follow-up's deal, a timeline entry's record or a linked contact, gets a 44px tap area that reaches into the row's padding without moving anything, through the `tap-line` utility in `styles.css`. A tick box's label gives it the same 44px area around the 18px box.
- Controls that do opposite things, such as Delete and Cancel, sit at least 16px apart on a touch screen.
- The top bar, the bottom bar, full-screen panels and the floating Log activity button keep clear of a phone's notch, rounded corners and home bar, in both orientations.
- With a mouse, sizes stay as the chosen design has them, so a laptop looks as it did.

## Motion

The revenue line and its fill draw in once on load. Cards slide apart while one is dragged, by mouse or touch, and settle into place when dropped. A card held by touch lifts as it's picked up. In the compact layout the board settles on a stage after a swipe, and full-screen forms and search fade in as dialogs do. Dialogs fade in quickly. Switching between light and dark mode, by the menu or by the device under System, changes the colors at once, with no transition. Nothing else moves, and all of it stops under reduced motion.

## Words

Plain business English, short labels, no exclamation marks.

| Where | Text |
|---|---|
| Buttons | Add deal, Save deal, Delete deal, Log activity, Sign in, Sign out, Cancel, Close, More, Sort, Show all 16 follow-ups |
| Menu | Account menu, for screen readers. Theme: Light, Dark, System. Sign out. |
| Search | Search. Organizations, Contacts, Deals. No matches for "harbor". Couldn't search. Try typing again. |
| Bottom bar | Dashboard, Organizations (Orgs under 360px), Contacts, Deals, Pipeline |
| Card menu | Move deal, for screen readers. Move to: New, Qualified, Proposal, Negotiation, Won, Lost. Move up. Move down. |
| Sort menu | Sort by: then the column names, as in the tables. |
| Sign-in screen | Email. Password. Sign in. No account? Ask whoever runs Accountable to add you. |
| Sign-in errors | That email and password don't match. Can't reach the sign-in service. Check your internet connection. |
| Who did it | Added, Last changed, Added by Dana Reyes, Sample data |
| Messages | Deal saved. Deal deleted. |
| Errors | Enter a name. Choose an organization. |
| Empty table | No deals yet. Add the first one. |
| Empty funnel | Deals will show here once you've added some. |
| Empty follow-ups | No follow-ups due. |
| Connection lost | Can't reach Accountable. Check your internet connection. |
| Failed read | Couldn't load this. |
| Failed read, with something already showing | Couldn't refresh this, so it may be out of date. |
| Delete dialog | Delete Harbor & Pine? Its 4 contacts and 3 deals will stay, with no organization. This can't be undone. |

Money always carries its currency, as in `$48,000`. Dates read `Oct 31, 2026`, and times read `Oct 31, 3:20 PM`.

## Chosen design

The project owner compared three mockups and chose:

- **Mockup 2, Work desk:** the page shell and the dashboard.
- **Mockup 3, Deal wall:** the style of the pipeline board.
- **A new top-down sales funnel** in place of Mockup 2's funnel bars, in the style common in sales CRMs.

`docs/mockups/4-chosen-design.html` brings these together, with `4-chosen-design-dashboard.png` and `4-chosen-design-pipeline.png` beside it. The app is built to it, and a change to a screen it shows is compared with it. The mockup shows light mode only, and has no search box, menu or sign-in screen. Those follow [the shell's screen](shell.md#screen) and [the sign-in screen](people.md#screen), in the mockup's style. Dark mode keeps the same layout, with the colors in [Visual design](#visual-design), and `docs/changes/dark-mode/` holds screenshots of the dashboard and the pipeline in both modes. Mockups 1 to 3 stay in the folder as a record of the options, and aren't a reference for the build.

The mockup shows only the wide layout. The compact and medium layouts follow the screens in each area file, in the mockup's style: the same tokens, type, shapes and quiet panels, with the revenue chart still the one bold thing on the dashboard. `docs/changes/responsive/` holds screenshots of every section at phone, tablet and laptop size, in both modes, and a change to a screen is compared with those as well as with the mockup.

The figures in the mockups come from `docs/mockups/shared.js` and are examples. The app's sample data follows M1 to M5.
