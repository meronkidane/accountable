# Spec: Accountable

This spec describes Accountable as it stands today: what it does and how it's built. It's the authority on how the product behaves. This file is the summary: the problem, the product, the decisions, the terms and an index. The detail lives in one file per area in `docs/specs/`, listed in the [index](#index). Every change has its own folder under `docs/changes/`, with an intent saying what the change is for and a plan for building it, and a change that alters the product updates this file and the area files it affects to match before it's finished. If the code and the spec disagree, one of them is wrong.

The chosen design is `docs/mockups/4-chosen-design.html`, described under [Chosen design](specs/design.md#chosen-design). It sets the layout and look, and the spec matches it.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections, Dashboard, Organizations, Contacts, Deals and Pipeline, and four kinds of record: organizations, contacts, deals and activities. It comes with realistic sample data, so every screen looks alive the first time it starts.

### Users

- One salesperson, using Accountable on their own computer every day with their own real data. They start from the sample data to look around, then clear it and type in their own records. The rest of the sales team joins later.
- No other systems are involved.

### Not in Accountable yet

Sign-in, user accounts or several users sharing the same data; a record of who did what; using it from anywhere but the computer it runs on; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Decisions

The project owner's decisions on the main concerns raised while specifying Accountable.

### Decided

1. **Six stages, five brand colors: the stages keep the brand's order.** New is Sea Green, Qualified is Marigold, Proposal is Coral and Negotiation is Cerulean. Lost takes the fifth color, Raspberry, and Won is Midnight. The colors can't carry meaning alone: the chart validator puts Marigold and Coral just under its line for telling colors apart (14.5 against 15), and Sea Green, Marigold and Coral are all below 3:1 on white. So every stage color in this spec has the stage's name beside it.
2. **Small chips use slightly darker Raspberry and Cerulean.** White text on the brand colors is 3.62:1 and 3.96:1, below the usual 4.5:1 minimum for small text. Small chips use `#D23E62` and `#107FA4` instead, which reach 4.5:1 and look almost the same. This is an agreed exception to the brand, for small chips only. See [the color tokens](specs/design.md#color-tokens). The pipeline band, the funnel, the pipeline's column headers and the delete buttons keep the exact brand colors, so small white text on their Cerulean and Raspberry fills stays at 3.96:1 and 3.62:1.
3. **No undo on the pipeline.** Dropping a card on Won replaces the expected close date and any hand-set probability, and makes the main contact a customer. Dragging it back restores none of these, but a message after the drop says exactly what changed.
4. **No backups or export.** Everything lives in `data/accountable.db`, so a reset, `git clean -x`, deleting the folder or losing the laptop loses it all. The two wipe commands show what will be lost and require typing `yes`, and `docs/STATUS.md` explains that copying the file is the backup.
5. **Windows and Linux are untested.** The one command is meant to work on Mac, Linux and Windows. The build avoids anything platform-specific, but it has only been run on a Mac, so the other two are unproven until someone tries them.
6. **Chrome only.** It's the one supported and tested browser. Safari and Firefox may work, but nobody has checked.
7. **The project owner checks the five answers by hand.** The end-to-end tests prove each of the five answers to [the problem](#the-problem) is within two clicks of the dashboard, and the project owner checks by hand that someone new, with no instructions, can find them.

### Worth knowing

8. **The fonts come from npm packages, not Google Fonts.** The brand skill says Google Fonts. The packages hold the same fonts, so they look the same and work offline.
9. **The stable drag-and-drop package has gone quiet.** `@dnd-kit/core` was last released in December 2024, though it's still by far the most used, at about 40 million downloads a week. Its successor, `@dnd-kit/react`, is active but still at 0.5.3. Accountable uses the stable package, whose React range covers React 19.
10. **The Won and Lost columns only get longer.** One could reach hundreds of cards. Every deal stays on the board, each column scrolls by itself, and a test drags cards at the 500-deal limit.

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
- Light or dark mode is remembered in this browser, not in the database, so it's not part of the data that seed, empty or a backup touch. Clearing the browser's data returns to light mode, and other tabs already open pick up a change when they're reloaded.
- What's Midnight in light mode becomes Sea Mist in dark mode: Won's fills and chips, the revenue line and the deals-won bars, with Midnight text on the Sea Mist fills. Every other stage keeps its exact brand color in both modes.

## Terms

| Term | Meaning |
|---|---|
| Today | The date on the computer running the app |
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
| App shell | [specs/shell.md](specs/shell.md) | N1 to N8 | The top bar, addresses, not-found pages, a backend that can't be reached, failed reads, the light and dark mode toggle |
| Organizations, contacts and deals | [specs/records.md](specs/records.md) | T1 to T9, F1 to F11, D1 to D3, R1 to R5 | The three tables, the add and edit forms, deleting, and the record pages |
| Deals and stage changes | [specs/deals.md](specs/deals.md) | S1 to S6 | What a stage change does to probability, close date, main contact and timeline, and the backend function that applies it |
| Activities and timelines | [specs/activities.md](specs/activities.md) | A1 to A5 | Logging activities, follow-ups, and what each timeline shows |
| Pipeline | [specs/pipeline.md](specs/pipeline.md) | P1 to P9 | The board, its figures, dragging cards and the messages after a drop |
| Dashboard | [specs/dashboard.md](specs/dashboard.md) | H1 to H9 | The summary line, headline figures, pipeline band, charts, funnel, follow-ups and recent activity |
| Sample data, running and keeping data | [specs/running.md](specs/running.md) | M1 to M5, C1 to C6 | The sample data, `npm run dev`, seed and empty, and first run |
| Quality, security and testing | [specs/quality.md](specs/quality.md) | Q1 to Q5 | Speed, console, keyboard, contrast and browser, keeping data on this computer, the checks and the tests |

### How it's built

| Area | File | Covers |
|---|---|---|
| Architecture | [specs/architecture.md](specs/architecture.md) | How the parts connect, the folder layout, the layout rules, the libraries, and the frontend's rules for data, today's date, light and dark mode and instant updates |
| Data model and API | [specs/data-and-api.md](specs/data-and-api.md) | The tables, their columns and build notes, and the API routes |
| Visual design | [specs/design.md](specs/design.md) | Color tokens, stage and chip colors, type, shapes, motion, words, and the chosen design |

Each area file also holds the parts of the design that belong only to it: its screen, its charts, its frontend rules or its backend rules.
