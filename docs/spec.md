# Spec: Accountable

This spec describes Accountable as it stands today: what it does and how it's built. It's the authority on how the product behaves. This file is the summary: the problem, the product, the decisions, the terms and an index. The detail lives in one file per area in `docs/specs/`, listed in the [index](#index). Every change has its own folder under `docs/changes/`, with an intent saying what the change is for and a plan for building it, and a change that alters the product updates this file and the area files it affects to match before it's finished. If the code and the spec disagree, one of them is wrong.

The chosen design is `docs/mockups/4-chosen-design.html`, described under [Chosen design](specs/design.md#chosen-design). It sets the layout and look, and the spec matches it.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections, Dashboard, Organizations, Contacts, Deals and Pipeline, and four kinds of record: organizations, contacts, deals and activities. Everyone signs in and works on the same records, and each record shows who added it. A search box in the top bar finds any organization, contact or deal, and a menu under your initials holds the theme and signing out. It comes with realistic sample data, so every screen looks alive the first time it starts.

It works on phones, tablets, laptops and large monitors. It's one app at the same addresses, with the same data and rules on every device, and the width of the window picks one of three layouts: [compact, medium or wide](#terms). On a phone, a bar at the bottom holds the five sections, tables become lists, forms fill the screen, the pipeline shows one stage at a time, and a deal can be moved by pressing and holding its card or from the card's menu. On a laptop it looks and works as it always has. Everything works by touch or with a mouse, no feature is missing from any layout, and no page scrolls sideways at any width from 320 px up, apart from the pipeline board itself.

### Users

- A small sales team, each signing in with their own email and password, using Accountable every day on the same shared data, on their phones and tablets as well as their computers.
- Whoever runs Accountable adds people in Supabase's dashboard, and deploys it to Render.
- Supabase holds the data and the sign-ins, and Render runs the app. No other systems are involved.

### Not in Accountable yet

Roles and permissions; a sign-up page, password reset, or signing in with Google or a magic link; a history of every change, beyond who added a record and who last changed it; who moved a deal; seeing others' changes without using the window again; moving the data in a local SQLite file to Supabase; an app in the App Store or Google Play; installing it on a phone's home screen; working offline; push notifications or follow-up reminders; smartwatches, TVs or screens narrower than 320 px; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Decisions

The project owner's decisions on the main concerns raised while specifying Accountable.

### Decided

1. **Six stages, five brand colors: the stages keep the brand's order.** New is Sea Green, Qualified is Marigold, Proposal is Coral and Negotiation is Cerulean. Lost takes the fifth color, Raspberry, and Won is Midnight. The colors can't carry meaning alone: the chart validator puts Marigold and Coral just under its line for telling colors apart (14.5 against 15), and Sea Green, Marigold and Coral are all below 3:1 on white. So every stage color in this spec has the stage's name beside it.
2. **Small chips use slightly darker Raspberry and Cerulean.** White text on the brand colors is 3.62:1 and 3.96:1, below the usual 4.5:1 minimum for small text. Small chips use `#D23E62` and `#107FA4` instead, which reach 4.5:1 and look almost the same. This is an agreed exception to the brand, for small chips only. See [the color tokens](specs/design.md#color-tokens). The pipeline band, the funnel, the pipeline's column headers and the delete buttons keep the exact brand colors, so small white text on their Cerulean and Raspberry fills stays at 3.96:1 and 3.62:1.
3. **No undo on the pipeline.** Dropping a card on Won replaces the expected close date and any hand-set probability, and makes the main contact a customer. Dragging it back restores none of these, but a message after the drop says exactly what changed.
4. **No backups or export.** The shared data lives in Postgres on Supabase, whose free plan keeps no backup you can restore, and there's no export. Anyone signed in can delete anything, and a delete can't be undone. The wipe commands refuse to touch Supabase. A local SQLite database is still lost with its file, and copying the file is its backup.
5. **Windows and Linux are untested.** The commands are meant to work on Mac, Linux and Windows. The build avoids anything platform-specific, but it has only been run on a Mac, so the other two are unproven until someone tries them.
6. **Current and previous Safari, Chrome, Edge and Firefox.** Accountable supports the current and previous major versions of Safari on iPhone and iPad, Chrome on Android, and Chrome, Edge, Firefox and Safari on a computer. The end-to-end tests run in Chrome and in Playwright's WebKit, Safari's engine, at phone and tablet sizes with touch as well as at laptop size. Firefox and Edge are checked by hand.
7. **The project owner checks by hand, on real devices.** The end-to-end tests prove each of the five answers to [the problem](#the-problem) is within two clicks of the dashboard on a laptop and within a few taps on a phone, and the project owner checks by hand that someone new, with no instructions, can find them. Before a change to what people see is called done, the project owner also tries it on a real iPhone, a real Android phone and a tablet, and has the final say on how it looks. Passing tests is necessary, but it isn't enough.

### Worth knowing

8. **The fonts come from npm packages, not Google Fonts.** The brand skill says Google Fonts. The packages hold the same fonts, so they look the same, and the app and its tests load nothing from outside but Supabase.
9. **The stable drag-and-drop package has gone quiet.** `@dnd-kit/core` was last released in December 2024, though it's still by far the most used, at about 40 million downloads a week. Its successor, `@dnd-kit/react`, is active but still at 0.5.3. Accountable uses the stable package, whose React range covers React 19, for touch as well as the mouse.
10. **The Won and Lost columns only get longer.** One could reach hundreds of cards. Every deal stays on the board, each column scrolls by itself, and a test drags cards at the 500-deal limit.
11. **`npm run dev` works on the shared data.** It uses the database in `DATABASE_URL`, which is Supabase, so whatever is tried there changes the team's real records, and a branch's migrations run against the shared database when it starts. `npm run dev:local` is for trying changes, and the tests and ui-check use it or their own copies.
12. **Free plans pause.** Render's free plan stops the app after a quiet spell, and the next visit waits up to about a minute while it starts. Supabase's free plan pauses a project that's unused for a week, until someone restores it in Supabase's dashboard.
13. **The tests never run on Postgres.** They use SQLite, so nothing runs a query on Postgres before it's deployed but `npm start` by hand. The queries keep to what behaves the same on both, and the data model's notes say how.
14. **`npm run dev:local` can be opened from a phone on the same Wi-Fi.** A documented option makes it reachable from other devices on the network and prints the address to open. Anyone on that Wi-Fi can reach it while it runs, but it only ever holds sample data and the local stand-in for sign-in, never the shared data on Supabase. Without the option, `npm run dev:local` and `npm run dev` can only be opened on the computer they run on. The team reaches the deployed app from a phone the same way as from a computer, so there's no separate preview command.
15. **WebKit isn't Safari on an iPhone.** Playwright's WebKit runs Safari's engine on a computer, with a phone's size and touch, but not iOS itself: the keyboard, the notch and home bar, and zooming are only proven on a real device, which is one reason for the hand check in decision 7.

### Open

1. **Whose today?** Late deals, overdue follow-ups, the dashboard's months and the close date set by a win all use today's date. The backend on Render runs in UTC, so for a team in US time zones its date turns over in the afternoon or evening, while the browser still shows the local date: a deal could be marked late, or won with tomorrow's close date, hours early. Recommended: one time zone for the whole team, held in a setting, used by both the backend and the frontend.

### Smaller calls

Say if you want any of these changed.

- Automatic stage-change entries can't be edited or deleted. They go only when their deal is deleted.
- A reopened deal keeps its close date, so it shows as late from the next day until someone sets a new date.
- A won or lost deal's close date can't be in the future, because its revenue would then be missing from the dashboard.
- A deal added straight into Won counts as a win, so its main contact becomes a customer. It gets no stage-change entry because nothing moved.
- The Won and Lost columns show their deal count and total value, but no expected revenue, because it would just repeat the value or show zero.
- Moving a deal to another stage from anywhere but dragging on the board, its card's menu included, puts it at the top of the new column. New deals go there too.
- Each card's menu can also move a deal up or down one place in its own column, and it's there in every layout, so the board can be used without dragging, by touch, mouse or keyboard.
- On a phone, picking up a card takes a press and hold, so scrolling or swiping across the board never moves one.
- In the bottom bar on screens under 360px wide, Organizations reads "Orgs", the only shortened name in the app, because the full word doesn't fit a fifth of the width.
- On a phone, the dashboard's Follow-ups shows the first 5 with a button to show the rest in place, so the charts aren't pushed far down the page. The other layouts list them all in a panel that scrolls by itself.
- In the medium layout the tables leave out the columns in [T11](specs/records.md#tables), such as Website, Job title and Probability, which are on each record's page.
- On a phone, a delete dialog stacks Delete above Cancel, 16px apart, and Cancel has the focus when it opens, in every layout.
- On a monitor wider than 1600px, the page stops growing and sits in the middle.
- Deal values are whole dollars, which keeps every total exact.
- The organization and contact pickers can add a missing record without leaving the form. Required links would otherwise mean cancelling a half-filled form to go and add it.
- The deal form narrows main contacts to the chosen organization, but nothing forces a match, because people change companies.
- A timeline follows the deal: changing a deal's main contact moves its entries to the new contact's timeline.
- Moving a deal to Qualified doesn't change the contact's Qualified status. They share a word and nothing else. Only Won changes a contact's status.
- The dashboard covers the last 12 months with no date filter, and the funnel covers every deal there has ever been.
- This month's figures sit beside last month's instead of showing a percentage change. Early in a month, any percentage would look like a collapse.
- The Stage column sorts in pipeline order, and the Status column sorts Lead, Qualified, Customer.
- Overdue follow-ups list oldest first.
- An activity's contact or deal can't be changed once it's logged, so the activity form needs no contact-or-deal picker.
- Sample Won and Lost columns start newest first.
- `npm test` runs the end-to-end tests on several workers, chosen from the machine's cores and memory, so the suite can be run often.
- At 500 deals, a task of up to about 250ms while dragging counts as smooth, so that cards can slide apart during a drag.
- The dashboard's won figures link to Deals showing Won deals only. Deals has no stage filter of its own, so this one only shows after following those links, with a button to show every stage.
- Moving between open stages in the deal form leaves the close date alone, including one that's just been typed. A trip through Won or Lost and back restores it.
- Leaving the When box untouched keeps an activity's exact time. The box only holds minutes.
- The theme is remembered in this browser, not in the database or with the person, so it stays the same after signing out and doesn't follow anyone to another computer or phone. Clearing the browser's data returns to System, and other tabs already open pick up a change when they're reloaded.
- System is the theme until someone picks another.
- Search shows up to 5 of each kind of record, and finds names only. The tables' search boxes still match every text column.
- Record pages show who last changed a record as well as who added it, and leave out the second line if nothing has changed since.
- Someone removed from Supabase keeps their name on what they added.
- Someone removed in Supabase can keep working until their sign-in token runs out, up to an hour, and a changed display name shows from their next renewal or sign-in. The backend checks each token's signature against Supabase's published keys rather than asking Supabase about every request, which would slow every request and fail whenever Supabase was slow.
- If Supabase's signing keys can't be fetched while answering a request, the reply is an error, not a request to sign in again, so a network problem never signs anyone out.
- A browser that refuses storage can still sign in, but only for that tab until it's reloaded.
- When two people change the same record, the last save wins, with no warning.
- What's Midnight in light mode becomes Sea Mist in dark mode: Won's fills and chips, the revenue line and the deals-won bars, with Midnight text on the Sea Mist fills. Every other stage keeps its exact brand color in both modes.

## Terms

| Term | Meaning |
|---|---|
| Today | See [open question 1](#open). Until it's settled, the date on the computer running the backend. |
| Shown name | A person's display name from Supabase, or their email if they have none. "Sample data" for sample records. |
| Open deal | Stage is New, Qualified, Proposal or Negotiation |
| Closed deal | Stage is Won or Lost |
| Late deal | An open deal whose close date is before today. A deal due today isn't late. |
| Expected revenue | Value times probability, rounded to the nearest dollar for each deal, then added up. Halves round up, on both the backend and the frontend, using whole-number arithmetic. Open deals only. |
| Month won | The calendar month of a Won deal's close date |
| Overdue follow-up | Not done, with a follow-up date before today |
| Upcoming follow-up | Not done, with a follow-up date of today or later |
| Blank link | A deal's organization or main contact, or a contact's organization, cleared by a delete. Shown as "None". |
| Compact layout | A window 320 to 767 px wide, such as a phone held upright or a narrow desktop window |
| Medium layout | A window 768 to 1023 px wide, such as a tablet held upright, a large phone on its side or a half-screen window |
| Wide layout | A window 1024 px wide or more, such as a tablet on its side, a laptop or a desktop monitor |
| Touch screen | Any screen used by touch, whatever its size. Anything that can be tapped on one is at least 44 by 44 px. |

## Index

Nothing on the [not yet](#not-in-accountable-yet) list is part of Accountable. Requirements are numbered by area, and the letter says which file holds them.

### What it does

| Area | File | Requirements | Covers |
|---|---|---|---|
| App shell | [specs/shell.md](specs/shell.md) | N1 to N15 | The three layouts, the navigation in each, the top bar, addresses, not-found pages, a backend that can't be reached, failed reads, the menu and its theme choice, the top bar's search, and keeping your place when the device turns or the window resizes |
| Sign-in and people | [specs/people.md](specs/people.md) | U1 to U12 | Signing in and out on any device, the backend's check on every request, who added and last changed each record, and several people working at once |
| Organizations, contacts and deals | [specs/records.md](specs/records.md) | T1 to T11, F1 to F14, D1 to D4, R1 to R9 | The three tables, their compact lists and medium columns, the add and edit forms on every screen and the keyboard each field brings up, deleting, and the record pages in each layout, calls and emails included |
| Deals and stage changes | [specs/deals.md](specs/deals.md) | S1 to S6 | What a stage change does to probability, close date, main contact and timeline, and the backend function that applies it |
| Activities and timelines | [specs/activities.md](specs/activities.md) | A1 to A6 | Logging activities, follow-ups, and what each timeline shows, in every layout |
| Pipeline | [specs/pipeline.md](specs/pipeline.md) | P1 to P13 | The board in each layout, its figures, dragging cards by mouse or touch, each card's move menu and the messages after a move |
| Dashboard | [specs/dashboard.md](specs/dashboard.md) | H1 to H11 | The summary line, headline figures, pipeline band, charts, funnel, follow-ups and recent activity, and how they stack on a phone |
| Sample data, running, deploying and keeping data | [specs/running.md](specs/running.md) | M1 to M6, C1 to C11 | The sample data, the settings, `npm run dev` and `dev:local` with its Wi-Fi option, seed and empty, building and deploying to Render, and first run |
| Quality, security and testing | [specs/quality.md](specs/quality.md) | Q1 to Q7 | Speed on a laptop and a mid-range phone, console, keyboard, touch, zoom, contrast and browsers, the screen sizes every screen is checked at, security, the checks and the tests at each screen size |

### How it's built

| Area | File | Covers |
|---|---|---|
| Architecture | [specs/architecture.md](specs/architecture.md) | How the parts connect, locally and on Render, the folder layout, the layout rules and the widths that pick each layout, the libraries, and the frontend's rules for data, today's date, light and dark mode and instant updates |
| Data model and API | [specs/data-and-api.md](specs/data-and-api.md) | The tables, their columns and build notes for SQLite and Postgres, who added and changed each record, and the API routes, search included |
| Visual design | [specs/design.md](specs/design.md) | Color tokens, stage and chip colors, type, shapes, motion, words, tap sizes and safe areas, and the chosen design and how it adapts to each layout |

Each area file also holds the parts of the design that belong only to it: its screen, its charts, its frontend rules or its backend rules.
