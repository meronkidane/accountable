# Spec: Accountable

This spec describes Accountable as it stands today: what it does and how it's built. It's the authority on how the product behaves. This file is the summary: the problem, the product, the decisions, the terms and an index. The detail lives in one file per area in `docs/specs/`, listed in the [index](#index). Every change has its own folder under `docs/changes/`, with an intent saying what the change is for and a plan for building it, and a change that alters the product updates this file and the area files it affects to match before it's finished. If the code and the spec disagree, one of them is wrong.

The chosen design is `docs/mockups/4-chosen-design.html`, described under [Chosen design](specs/design.md#chosen-design). It sets the layout and look, and the spec matches it.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections, Dashboard, Organizations, Contacts, Deals and Pipeline, and four kinds of record: organizations, contacts, deals and activities. Everyone signs in and works on the same records, and each record shows who added it. A search box in the top bar finds any organization, contact or deal, and a menu under your initials holds the theme and signing out. It comes with realistic sample data, so every screen looks alive the first time it starts.

### Users

- A small sales team, each signing in with their own email and password, using Accountable in Chrome every day on the same shared data.
- Whoever runs Accountable adds people in Supabase's dashboard, and deploys it to Render.
- Supabase holds the data and the sign-ins, and Render runs the app. No other systems are involved.

### Not in Accountable yet

Roles and permissions; a sign-up page, password reset, or signing in with Google or a magic link; a history of every change, beyond who added a record and who last changed it; who moved a deal; seeing others' changes without using the window again; moving the data in a local SQLite file to Supabase; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Decisions

The project owner's decisions on the main concerns raised while specifying Accountable.

### Decided

1. **Six stages, five brand colors: the stages keep the brand's order.** New is Sea Green, Qualified is Marigold, Proposal is Coral and Negotiation is Cerulean. Lost takes the fifth color, Raspberry, and Won is Midnight. The colors can't carry meaning alone: the chart validator puts Marigold and Coral just under its line for telling colors apart (14.5 against 15), and Sea Green, Marigold and Coral are all below 3:1 on white. So every stage color in this spec has the stage's name beside it.
2. **Small chips use slightly darker Raspberry and Cerulean.** White text on the brand colors is 3.62:1 and 3.96:1, below the usual 4.5:1 minimum for small text. Small chips use `#D23E62` and `#107FA4` instead, which reach 4.5:1 and look almost the same. This is an agreed exception to the brand, for small chips only. See [the color tokens](specs/design.md#color-tokens). The pipeline band, the funnel, the pipeline's column headers and the delete buttons keep the exact brand colors, so small white text on their Cerulean and Raspberry fills stays at 3.96:1 and 3.62:1.
3. **No undo on the pipeline.** Dropping a card on Won replaces the expected close date and any hand-set probability, and makes the main contact a customer. Dragging it back restores none of these, but a message after the drop says exactly what changed.
4. **No backups or export.** The shared data lives in Postgres on Supabase, whose free plan keeps no backup you can restore, and there's no export. Anyone signed in can delete anything, and a delete can't be undone. The wipe commands refuse to touch Supabase. A local SQLite database is still lost with its file, and copying the file is its backup.
5. **Windows and Linux are untested.** The commands are meant to work on Mac, Linux and Windows. The build avoids anything platform-specific, but it has only been run on a Mac, so the other two are unproven until someone tries them.
6. **Chrome only.** It's the one supported and tested browser. Safari and Firefox may work, but nobody has checked.
7. **The project owner checks the five answers by hand.** The end-to-end tests prove each of the five answers to [the problem](#the-problem) is within two clicks of the dashboard, and the project owner checks by hand that someone new, with no instructions, can find them.

### Worth knowing

8. **The fonts come from npm packages, not Google Fonts.** The brand skill says Google Fonts. The packages hold the same fonts, so they look the same, and the app and its tests load nothing from outside but Supabase.
9. **The stable drag-and-drop package has gone quiet.** `@dnd-kit/core` was last released in December 2024, though it's still by far the most used, at about 40 million downloads a week. Its successor, `@dnd-kit/react`, is active but still at 0.5.3. Accountable uses the stable package, whose React range covers React 19.
10. **The Won and Lost columns only get longer.** One could reach hundreds of cards. Every deal stays on the board, each column scrolls by itself, and a test drags cards at the 500-deal limit.
11. **`npm run dev` works on the shared data.** It uses the database in `DATABASE_URL`, which is Supabase, so whatever is tried there changes the team's real records, and a branch's migrations run against the shared database when it starts. `npm run dev:local` is for trying changes, and the tests and ui-check use it or their own copies.
12. **Free plans pause.** Render's free plan stops the app after a quiet spell, and the next visit waits up to about a minute while it starts. Supabase's free plan pauses a project that's unused for a week, until someone restores it in Supabase's dashboard.
13. **The tests never run on Postgres.** They use SQLite, so nothing runs a query on Postgres before it's deployed but `npm start` by hand. The queries keep to what behaves the same on both, and the data model's notes say how.

### Open

1. **Whose today?** Late deals, overdue follow-ups, the dashboard's months and the close date set by a win all use today's date. The backend on Render runs in UTC, so for a team in US time zones its date turns over in the afternoon or evening, while the browser still shows the local date: a deal could be marked late, or won with tomorrow's close date, hours early. Recommended: one time zone for the whole team, held in a setting, used by both the backend and the frontend.

### Smaller calls

Say if you want any of these changed.

- Automatic stage-change entries can't be edited or deleted. They go only when their deal is deleted.
- A reopened deal keeps its close date, so it shows as late from the next day until someone sets a new date.
- A won or lost deal's close date can't be in the future, because its revenue would then be missing from the dashboard.
- A deal added straight into Won counts as a win, so its main contact becomes a customer. It gets no stage-change entry because nothing moved.
- The Won and Lost columns show their deal count and total value, but no expected revenue, because it would just repeat the value or show zero.
- Moving a deal to another stage from anywhere but the board puts it at the top of the new column. New deals go there too.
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
- The theme is remembered in this browser, not in the database or with the person, so it stays the same after signing out and doesn't follow anyone to another computer. Clearing the browser's data returns to System, and other tabs already open pick up a change when they're reloaded.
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

## Index

Nothing on the [not yet](#not-in-accountable-yet) list is part of Accountable. Requirements are numbered by area, and the letter says which file holds them.

### What it does

| Area | File | Requirements | Covers |
|---|---|---|---|
| App shell | [specs/shell.md](specs/shell.md) | N1 to N12 | The top bar, addresses, not-found pages, a backend that can't be reached, failed reads, the menu and its theme choice, and the top bar's search |
| Sign-in and people | [specs/people.md](specs/people.md) | U1 to U11 | Signing in and out, the backend's check on every request, who added and last changed each record, and several people working at once |
| Organizations, contacts and deals | [specs/records.md](specs/records.md) | T1 to T9, F1 to F11, D1 to D3, R1 to R6 | The three tables, the add and edit forms, deleting, and the record pages |
| Deals and stage changes | [specs/deals.md](specs/deals.md) | S1 to S6 | What a stage change does to probability, close date, main contact and timeline, and the backend function that applies it |
| Activities and timelines | [specs/activities.md](specs/activities.md) | A1 to A5 | Logging activities, follow-ups, and what each timeline shows |
| Pipeline | [specs/pipeline.md](specs/pipeline.md) | P1 to P9 | The board, its figures, dragging cards and the messages after a drop |
| Dashboard | [specs/dashboard.md](specs/dashboard.md) | H1 to H9 | The summary line, headline figures, pipeline band, charts, funnel, follow-ups and recent activity |
| Sample data, running, deploying and keeping data | [specs/running.md](specs/running.md) | M1 to M6, C1 to C10 | The sample data, the settings, `npm run dev` and `dev:local`, seed and empty, building and deploying to Render, and first run |
| Quality, security and testing | [specs/quality.md](specs/quality.md) | Q1 to Q5 | Speed, console, keyboard, contrast and browser, security, the checks and the tests |

### How it's built

| Area | File | Covers |
|---|---|---|
| Architecture | [specs/architecture.md](specs/architecture.md) | How the parts connect, locally and on Render, the folder layout, the layout rules, the libraries, and the frontend's rules for data, today's date, light and dark mode and instant updates |
| Data model and API | [specs/data-and-api.md](specs/data-and-api.md) | The tables, their columns and build notes for SQLite and Postgres, who added and changed each record, and the API routes, search included |
| Visual design | [specs/design.md](specs/design.md) | Color tokens, stage and chip colors, type, shapes, motion, words, and the chosen design |

Each area file also holds the parts of the design that belong only to it: its screen, its charts, its frontend rules or its backend rules.
