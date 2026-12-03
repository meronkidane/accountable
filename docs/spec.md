# Spec: the Accountable MVP

`docs/intent.md` says what we're building and why. This spec turns it into requirements, numbered so the plan and the tests can refer to them, and a design: the architecture, data, API, screens and look. It follows `docs/TECH_STACK.md` and the brand skill (`.claude/skills/brand/SKILL.md`).

## Concerns

These need your answer before the build. Each has a recommendation, and the rest of the spec already assumes it, so "go with the recommendations" is a complete answer.

### 1. Some of the brand's color pairings fail WCAG 2.2 AA

The brand pairs Cerulean and Raspberry with white text. That gives 4.0:1 and 3.6:1, short of the 4.5:1 that AA needs for normal-size text. Sea Green, Marigold and Coral reach only 1.9:1, 1.6:1 and 2.4:1 on white. That's fine for fills behind Midnight text, but too faint for text, and below the 3:1 that AA needs for lines, icons and chart marks. The brand already says to darken Sea Green and Marigold for text.

**Recommendation:** keep every brand color exactly as it is for fills and large areas with Midnight text. Add darker shades of the same hues for colored text, for lines and icons, and for fills that carry white text (3.7). For example, the Delete button is Raspberry `#D12557` with white text (5.1:1), not `#EF476F`.

### 2. WCAG 2.2 AA needs a layout that works at 400% zoom

The Reflow rule (1.4.10) says that at 400% zoom, which makes a laptop's view 320 pixels wide, everything must still work without scrolling sideways. Tables and the pipeline board are allowed to scroll. So Accountable needs a narrow layout, even though a phone layout is out of scope.

**Recommendation:** one layout that adapts down to 320 pixels. The sidebar folds into a Menu button, and dashboard panels and form fields stack in one column. It's checked at 400% zoom in Chrome, and never designed or tested for phones. The alternative is to accept this one known gap in AA.

WCAG 2.2 also means each pipeline card gets a Move menu, so a deal can be moved without dragging (2.5.7). That isn't optional, so it's in the spec without a question.

### 3. Six stages, five brand colors

The brand gives five colors for things side by side, in the order Sea Green, Marigold, Coral, Cerulean, Raspberry, but the pipeline has six stages.

**Recommendation:**

| Stage | Color |
|---|---|
| New | Slate, a gray made from Midnight |
| Qualified | Marigold |
| Proposal | Cerulean |
| Negotiation | Coral |
| Won | Sea Green |
| Lost | Raspberry |

- Won reads as success and Lost as a loss.
- Marigold and Coral are hard to tell apart next to each other, so this order keeps them apart. The order passed a color-blindness check, and the written stage names cover its one close pair, Negotiation and Won.
- Stage names always appear with the color.
- Contact statuses match: Lead is Slate, Qualified is Marigold and Customer is Sea Green.

This departs from the brand's order, so it's your call.

### 4. A main contact who moves to another organization

Every deal's main contact must belong to the deal's organization. Changing the organization of a contact who is the main contact on deals would break that rule.

**Recommendation:** don't allow the change until each of those deals has another main contact. The message lists the deals, as a blocked delete does.

The alternatives are:

- Move the deals too, which is wrong when the deal stays with the old company.
- Allow deals whose main contact works somewhere else.

### 5. Reopening a won or lost deal

The intent doesn't say what happens when a won or lost deal moves back to an open stage.

**Recommendation:** when a deal is reopened:

- It takes the stage's usual probability.
- Its lost reason is cleared.
- Its main contact stays a customer.
- Its close date stays as it was. That date has usually passed, so the deal shows as late until you set a new expected close date.

The alternative is to ask for a new expected close date when a deal is reopened.

### 6. A deal with a new organization needs a contact first

Every deal needs a main contact from its organization. So a deal with a brand-new company takes three steps: add the organization, add a contact on its page, then add the deal from there.

**Recommendation:** keep that for the MVP. If the organization has no contacts yet, the deal form says so and links to the organization's page.

The alternative is to let the deal form create the main contact in place. That saves two steps, but it adds a form inside a form.

## Decisions to check

The intent was silent on these, so the spec made a choice. Each one is easy to change.

- **Stage changes are a record.** They can't be edited or deleted, except along with their deal (REC-5).
- **Probability on closed deals is fixed.** A won deal is always 100% and a lost deal 0%. Probability can be set by hand only on open deals (STAGE-2).
- **Close dates.** Every deal needs an expected close date. A new open deal defaults to 30 days from today (3.6).
- **When a deal becomes late.** A deal due today isn't late; it's late from the next day (STAGE-8).
- **Changing stage in the edit form.** It follows the same rules as dragging, and puts the deal at the top of its new column. New deals also start at the top (3.3).
- **Contact timelines.** A contact's timeline follows the deals they're the main contact for now. If a deal gets a new main contact, its history moves with it (CON-3).
- **Lists on a record's page.** The contacts and deals on a record's page are short lists, without their own search or sort. Search, sort, add, edit and delete are on the three tables (2.9).
- **Organizations table.** It also shows each organization's number of contacts, number of open deals and open pipeline value (ORG-1).
- **Dashboard period.** The dashboard covers the last 12 months, this month included. The funnel counts the deals created in those months (3.4).
- **Follow-ups on the dashboard.** The list shows 20 at a time, with a button for more, so every open follow-up can be reached (DASH-6).
- **Money format.** Money is in whole US dollars with the $ sign, such as $12,500. Chart axes shorten it, such as $40K (3.7).
- **Date format.** Dates look like Dec 3, 2026, in the computer's own time zone (3.7).
- **Where the data lives.** The data is in `data/accountable.db` in the project folder. Deleting the folder deletes the data (3.1).
- **Performance dataset.** `npm run seed -- --large` loads it, after the same confirmation question (3.12).
- **Won and Lost columns.** They go by close date, so changing a won deal's close date to an older one takes it off the board (PIPE-1).

## 1. Scope

The MVP is a sales CRM for one salesperson, on their own computer, in Google Chrome. It has five sections: Dashboard, Pipeline, Deals, Contacts and Organizations. It keeps four kinds of record: organizations, contacts, deals and activities. What's out of scope is listed in section 5.

## 2. Requirements

### 2.1 Running Accountable and keeping data (RUN)

- **RUN-1** With Node 24 or later and uv installed, `npm run dev` is the one command, as `docs/STATUS.md` will describe.
  - On a fresh copy, it installs everything else it needs: the npm packages, and through uv, Python 3.12 and the Python packages. That needs internet once and can take a few minutes.
  - It starts the backend and the frontend together and prints the address to open, http://localhost:5173.
- **RUN-2** That command and every other npm script work the same on macOS, Linux and Windows.
- **RUN-3** When there's no database yet, the backend creates one and fills it with the sample data (3.11). It never replaces an existing database when it starts.
- **RUN-4** Every change is saved to the database as it's made, and nothing lives only in the browser. A refresh or a restart shows every change made before.
- **RUN-5** `npm run seed` asks in the terminal before it replaces all data with fresh sample data, dated from that day. It keeps no copy of the old data (3.12).
- **RUN-6** After the first run, Accountable needs no internet connection, and the page makes no requests to other sites. Fonts, icons and scripts all come from the app itself.
- **RUN-7** Accountable listens only on this computer, because it has no sign-in.
- **RUN-8** It works in the current Google Chrome on macOS, Linux and Windows, and normal use logs no errors in the browser's console.

### 2.2 Records (REC)

- **REC-1 Organization:** name (required), website, industry, notes.
- **REC-2 Contact:**
  - name (required)
  - organization (required)
  - status: lead, qualified or customer. A new contact is a lead unless another status is chosen.
  - email, phone, job title
- **REC-3 Deal:**
  - name (required)
  - organization (required)
  - main contact (required, and from the deal's organization)
  - stage (required)
  - value in whole US dollars (required, $0 or more)
  - probability of close, 0 to 100%
  - expected close date (required). It becomes the actual close date when the deal is won or lost.
  - lost reason: required for a lost deal and empty otherwise
- **REC-4 Activity:**
  - type: note, call or email
  - the contact or the deal it's logged on (exactly one)
  - description (required)
  - when it happened (required, a date and time, now by default)
  - follow-up date (optional)
  - done, which applies only when there's a follow-up date
- **REC-5 Stage change:** recorded automatically whenever a deal changes stage, with the old stage, the new stage and the time. It can't be edited or deleted on its own, and it's deleted with its deal.
- **REC-6** Every record keeps when it was created and when it last changed.

### 2.3 Stage rules (STAGE)

- **STAGE-1** The stages, in order, with their usual probability of close:

  | Stage | Usual probability |
  |---|---|
  | New | 10% |
  | Qualified | 25% |
  | Proposal | 50% |
  | Negotiation | 75% |
  | Won | 100% |
  | Lost | 0% |

  The first four are the open stages. Won and Lost are closed.
- **STAGE-2** A new deal starts with its stage's usual probability.
  - Whenever a deal changes stage, it takes the new stage's usual probability. This applies however the stage changes: by dragging, by the card's Move menu or in the edit form.
  - A probability set by hand on an open deal is kept until the next stage change.
  - A won deal is always 100% and a lost deal always 0%.
- **STAGE-3** Each stage change adds an entry such as "Moved from Proposal to Negotiation". It shows in the deal's timeline, its main contact's timeline and the dashboard's recent activity. Reordering cards within a column adds nothing.
- **STAGE-4** A deal moved to Won or Lost gets today as its close date. The date can still be edited.
- **STAGE-5** Moving a deal to Lost asks why it was lost: price, timing, competitor, no decision or other. Cancelling leaves the deal as it was, in its old column and place.
- **STAGE-6** Moving a deal to Won makes its main contact a customer if they aren't one already, and a message says so. Their status can still be changed by hand.
- **STAGE-7** When a won or lost deal moves back to an open stage, it takes that stage's usual probability and its lost reason is cleared. Its close date and its main contact's status stay as they were (concern 5).
- **STAGE-8** A deal is late when it's open and its expected close date is before today. Late deals carry a "Late" badge in the Deals table, on their pipeline card and on their page.

### 2.4 Dashboard (DASH)

The landing page, at `/`. The exact definitions are in 3.4.

- **DASH-1** Four headline figures:
  - revenue won this month, with last month's figure beside it
  - deals won this month, with last month's figure beside it
  - the open pipeline: its total value and how many open deals there are
  - the open pipeline's expected revenue
- **DASH-2** A line chart of revenue won in each of the last 12 months. This month is included and marked as "so far".
- **DASH-3** A bar chart of deals won in each of the same 12 months.
- **DASH-4** The open pipeline by stage: each open stage's total value, number of deals and expected revenue.
- **DASH-5** A sales funnel. It shows how much value reached each stage from New to Won, for the deals created in the last 12 months, and the share of value that carried on from each stage to the next.
- **DASH-6** Follow-ups: every open follow-up, with the number overdue.
  - Overdue ones come first, most overdue first. Then come those due today, then the upcoming ones, soonest first.
  - Each shows what it is, the contact or deal it's on, and when it's due.
  - Each can be marked done right there, which takes it off the list.
  - 20 show at first, with a button for the next 20.
- **DASH-7** Recent activity: the 10 newest entries from all the timelines, both activities and stage changes, newest first. Each links to its contact or deal.
- **DASH-8** The figures match the data whenever the dashboard is shown. A deal just won or a follow-up just logged is already counted, and a deal won today counts in this month.
- **DASH-9** Each chart can be shown as a table, and states its main point in text for screen readers.

### 2.5 Organizations (ORG)

- **ORG-1** A table of organizations that follows the TABLE rules. It shows each one's name, industry, website, number of contacts, number of open deals and open pipeline value.
- **ORG-2** An organization's page shows its details and notes, its open pipeline and revenue won, its contacts and its deals. "Add contact" and "Add deal" open the form with the organization already filled in.
- **ORG-3** An organization can't be deleted while it has contacts or deals (DEL-3).

### 2.6 Contacts (CON)

- **CON-1** A table of contacts that follows the TABLE rules. It shows each one's name, status, organization, job title, email and phone, with a status filter: All, Leads, Qualified, Customers.
- **CON-2** A contact's page shows:
  - their details, with the email and phone as links that start an email or a call
  - their organization
  - the deals they're the main contact for
  - their timeline

  "New deal" opens the form with the contact and their organization filled in.
- **CON-3** A contact's timeline shows the activities logged on them. It also shows the activities and stage changes of the deals they're the main contact for, each marked with the deal's name.
- **CON-4** A contact can't be deleted while they're the main contact on any deal (DEL-3). Deleting a contact also deletes the activities logged on them.
- **CON-5** A contact's organization can't be changed while they're the main contact on any deal. The message lists those deals (concern 4).

### 2.7 Deals (DEAL)

- **DEAL-1** A table of deals that follows the TABLE rules. It shows each deal's name, organization, main contact, stage, value, probability and close date. Its filter offers All, Open, Late or any one stage.
- **DEAL-2** A deal's page shows its details and its timeline of activities and stage changes. The details are:
  - organization and main contact
  - stage, value, probability and expected revenue
  - expected or actual close date
  - lost reason, for a lost deal
- **DEAL-3** The deal form:
  - The main contact can only be chosen from the deal organization's contacts. Changing the organization clears the main contact.
  - Choosing a stage fills in that stage's usual probability.
  - If the organization has no contacts yet, the form says so and links to the organization's page (concern 6).
- **DEAL-4** Deleting a deal also deletes its activities and stage changes.

### 2.8 Pipeline (PIPE)

- **PIPE-1** A board at `/pipeline` with one column per stage, in order. Won and Lost show only the deals whose close date is within the last 30 days. Older closed deals are in the Deals table.
- **PIPE-2** Each card shows the deal's name, its organization, value and close date, and a Late badge when it's late. The name links to the deal's page. Cards stay in the order they were put in.
- **PIPE-3** Dragging a card to another column changes the deal's stage, following the STAGE rules. A card can be dropped anywhere in any column, its own included. It stays exactly where it was dropped, after a refresh too.
- **PIPE-4** Every move can be made with the keyboard: pick a card up, move it between places and columns, then drop it or cancel. Screen readers announce each step.
- **PIPE-5** Every move can be made without dragging. Each card has a Move menu with the stages, Move up and Move down.
- **PIPE-6** The figures on the board:
  - The board shows how many deals are open and their total value and expected revenue.
  - Each column shows its number of deals and total value. The open columns also show their expected revenue.
  - All these figures change the moment a card moves, before the server confirms the move.
  - If the move can't be saved, the card goes back and a message says what went wrong.
- **PIPE-7** Each column has an "Add deal" button that opens the deal form at that stage. A new deal appears at the top of its column.

### 2.9 Tables (TABLE)

These rules apply to the Organizations, Contacts and Deals tables.

- **TABLE-1** A search box filters the table as you type. It matches any part of the text in the table's columns, such as names, emails, job titles, industries and websites, ignoring case.
- **TABLE-2** Clicking a column heading sorts by that column, and clicking again reverses the order. The sorted column and its direction are shown, and announced to screen readers.
- **TABLE-3** Each page shows 50 rows, with page controls and a count such as "Showing 1–50 of 1,234".
- **TABLE-4** The search, filter, sort and page are kept in the page's address, so a refresh or the Back button keeps them.
- **TABLE-5** Each table has a button to add a record, and every row has Edit and Delete. A record's name links to its page.
- **TABLE-6** An empty table says so. When a search or filter is the reason, it offers to clear it.

### 2.10 Search everywhere (SRCH)

- **SRCH-1** Every screen has a search field at the top. As you type, it finds organizations by name or website, contacts by name or email, and deals by name.
- **SRCH-2** The results:
  - They're grouped by kind, up to five of each.
  - Each result has a detail that tells it apart from the others: a contact's organization, or a deal's stage and value.
  - Choosing a result opens its page.
  - "Show all" opens the matching table with the search filled in.
- **SRCH-3** Ctrl+K, or ⌘K on a Mac, jumps to the search field, and the search works fully from the keyboard.

### 2.11 Activities and follow-ups (ACT)

- **ACT-1** A contact's or deal's page has a form at the top of its timeline. It logs a note, call or email, with an optional follow-up date.
- **ACT-2** A timeline lists its entries newest first, by when they happened, stage changes included. A long timeline shows 50 entries, with a button for older ones.
- **ACT-3** Activities can be edited and deleted from the timeline. Deleting asks first.
- **ACT-4** A follow-up stays open until it's marked done, on the dashboard or in its timeline. In the timeline, it can also be marked not done again.
- **ACT-5** An open follow-up is overdue when its date is before today, due today on the day itself, and upcoming after that.

### 2.12 Deleting (DEL)

- **DEL-1** Every delete asks first. The dialog names the record and says what happens to the records linked to it, such as "Its 4 activities will be deleted too."
- **DEL-2** The dialog also says that the delete can't be undone.
- **DEL-3** When a delete is blocked, the dialog says why and lists the records in the way, each linking to its page, so they can be moved or deleted first.
- **DEL-4** After a record is deleted from its own page, Accountable goes back to its table.

### 2.13 Accessibility (A11Y)

- **A11Y-1** Every screen meets WCAG 2.2 AA. An automated check with axe finds no problems on any screen or dialog.
- **A11Y-2** Everything can be done with the keyboard alone, including moving a deal (PIPE-4), and the focus is always clearly visible.
- **A11Y-3** Everything can be done with a screen reader. Every page has landmarks and one page title, every control has a label, and updates are spoken: search results, saves, moves and errors.
- **A11Y-4** Contrast meets these levels, using the colors in 3.7:
  - Text has 4.5:1, or 3:1 when it's large.
  - Controls, focus rings and chart marks have 3:1, or carry a text label.
- **A11Y-5** Color is never the only signal. Stages, statuses, late deals and overdue follow-ups always have words too.
- **A11Y-6** At 400% zoom, a view 320 pixels wide, every screen still works without scrolling sideways. Only the tables and the board scroll sideways, inside their own area (concern 2).
- **A11Y-7** Everything you can click or tap is at least 24 by 24 pixels, and nothing that stays fixed on screen covers the focused element.

### 2.14 Performance (PERF)

- **PERF-1** With about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities, every screen loads, and every search and sort responds, within about a second on a typical laptop.
- **PERF-2** A dataset of that size can be loaded on demand, for the tests and for trying it by hand (3.11).

### 2.15 Look and feel (LOOK)

- **LOOK-1** Every screen follows the brand: its fonts, colors, surfaces and tone, as 3.7 applies them. The brand takes priority over general design advice.
- **LOOK-2** The fonts come with the app, so it looks the same with no internet connection.
- **LOOK-3** Light mode, designed for laptop and desktop screens, and still working when narrow (A11Y-6).
- **LOOK-4** Every screen is sharp, modern and professional, and the dashboard is visually stunning. The chosen mockup (section 4) sets the standard.
- **LOOK-5** The words follow the brand's tone:
  - plain business English
  - short labels in sentence case
  - no exclamation marks
  - money always with its currency

### 2.16 How the success criteria are covered

| Success criterion in intent.md | Requirements |
|---|---|
| 1. One command, then the dashboard with sample data | RUN-1, RUN-2, RUN-3, RUN-8, DASH |
| 2. Add, find, sort, edit and delete; changes kept; delete rules; reset | REC, TABLE, DEL, ORG-3, CON-4, DEAL-3, RUN-4, RUN-5 |
| 3. Filters, linked records, adding from a record's page, search everywhere | CON-1, CON-2, DEAL-1, ORG-2, SRCH |
| 4. Moving deals on the board, order kept, totals, adding in a column, late deals, Won and Lost | PIPE, STAGE |
| 5. Timelines and follow-ups | ACT, CON-3, STAGE-3, DASH-6 |
| 6. Dashboard figures match the data | DASH-1 to DASH-8 |
| 7. Sharp, on brand, fonts offline, a stunning dashboard | LOOK, RUN-6 |
| 8. WCAG 2.2 AA, automated check, keyboard alone | A11Y |
| 9. Quick with a few thousand records | PERF |
| 10. Used end to end in Chrome with no console errors | RUN-8, 3.12 |

## 3. Design

### 3.1 Architecture

```
Google Chrome ──> Vite dev server, React app ──/api──> FastAPI backend ──> SQLite file
                  localhost:5173                       127.0.0.1:8000      data/accountable.db
```

- **One address for the browser.** The browser loads the React app from Vite, and Vite passes every `/api` request on to the backend. The browser talks to a single address, so the backend needs no CORS.
- **Backend:** `backend/`, Python 3.12 with uv.
  - FastAPI serves the JSON API, through uvicorn.
  - Pydantic checks what comes in and shapes what goes out.
  - SQLAlchemy Core runs every query, with no raw SQL.
  - The business rules live in one module of plain functions, separate from the HTTP layer, so they're easy to test: stages, probabilities, late deals, positions and delete checks.
  - The backend uses only SQL that also works on PostgreSQL, because Supabase replaces SQLite later.
- **Database:** one SQLite file, `data/accountable.db` by default, kept out of git.
  - The `ACCOUNTABLE_DB` setting points to a different file, which is how the tests get their own.
  - Foreign keys are switched on for every connection.
- **Frontend:** `frontend/`, an npm workspace, using React with TypeScript and Vite. Its API types are generated from the backend's OpenAPI schema with openapi-typescript, so the two can't drift apart.
- **"Today"** is the computer's local date. The backend decides it and includes it in every response that depends on it, so the browser and the server always agree. Tests can fix it with `ACCOUNTABLE_TODAY`.
- **Times and dates.** Times are stored in UTC and shown in local time. Close dates and follow-up dates are calendar dates, with no time.

The frontend's libraries, all popular and well supported:

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching and refetching after changes | TanStack Query |
| Accessible building blocks: data table, dialogs, menus, select, combobox, number field, checkbox, radio buttons, toggle group, tooltip | React Aria Components |
| Pipeline drag and drop, with keyboard dragging and announcements | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Charts, drawn in SVG | Recharts |
| Forms and validation | React Hook Form with Zod |
| Styling with the brand's tokens | Tailwind CSS |
| Messages after an action | Sonner |
| Icons | Lucide |
| Date formatting and arithmetic | date-fns |
| The brand fonts, bundled | Fontsource packages for Instrument Sans, Instrument Serif and JetBrains Mono |

The backend uses FastAPI, Pydantic, SQLAlchemy, uvicorn and Faker (for the large dataset). It's tested with pytest and httpx.

### 3.2 Data model

All tables are defined with SQLAlchemy Core and created with `metadata.create_all` when the database is new. The MVP has no migrations; they come with Supabase. Every table also has `created_at` and `updated_at` timestamps, which the backend sets.

**organizations**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| website | text | optional; an http or https address; `https://` added when left out |
| industry | text | optional, up to 100 characters; the form suggests industries already in use |
| notes | text | optional, up to 5,000 characters |

**contacts**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| email | text | optional; must look like an email address |
| phone | text | optional, up to 50 characters |
| job_title | text | optional, up to 200 characters |
| organization_id | integer | required; references organizations; the organization can't be deleted while referenced |
| status | text | `lead`, `qualified` or `customer`; `lead` by default |

`(id, organization_id)` is unique, so that deals can reference the pair.

**deals**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| organization_id | integer | required; references organizations; the organization can't be deleted while referenced |
| contact_id | integer | required; `(contact_id, organization_id)` references `contacts (id, organization_id)`, so the database itself keeps the main contact in the deal's organization (CON-5) |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value | integer | whole US dollars, 0 to 100,000,000 |
| probability | integer | 0 to 100 |
| close_date | date | required |
| lost_reason | text | `price`, `timing`, `competitor`, `no_decision` or `other`; required when lost, empty otherwise |
| position | real | the deal's place in its stage's column; smaller is higher |

**activities**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| type | text | `note`, `call` or `email` |
| contact_id | integer | references contacts; deleted with the contact |
| deal_id | integer | references deals; deleted with the deal |
| description | text | required, up to 5,000 characters |
| occurred_at | timestamp (UTC) | required |
| follow_up_date | date | optional |
| done | boolean | false by default; can be true only when there's a follow-up date |

A check constraint makes sure exactly one of `contact_id` and `deal_id` is set.

**stage_changes**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| deal_id | integer | references deals; deleted with the deal |
| from_stage, to_stage | text | stages |
| changed_at | timestamp (UTC) | when the move happened |

**Indexes and sorting.** These columns are indexed:

- contacts: `organization_id`, `status`, `name`
- deals: `organization_id`, `contact_id`, `(stage, position)`, `close_date`
- activities: `contact_id`, `deal_id`, `(done, follow_up_date)`, `occurred_at`
- stage_changes: `deal_id`, `changed_at`

Names sort without regard to case.

### 3.3 Rules in detail

**Changing a deal's stage.** The board, the Move menu and the edit form all use the same function. When the stage doesn't change, only the position does. When it does change, one transaction does all of this:

1. Records a stage change with the old stage, the new stage and the time.
2. Sets the probability to the new stage's usual one.
3. For Won or Lost, sets the close date to today.
4. For Lost, stores the reason. Without one, the request is refused. When the deal leaves Lost, the reason is cleared.
5. For Won, makes the main contact a customer if they aren't one, and says so in the response.
6. Places the deal in its new column, as described next.

**Positions.**

- The browser sends the ID of the card just above the drop point, or none for the top.
- The backend puts the deal between that card and the next one down in the same stage, using the midpoint of their two positions.
- When the gap between positions gets too small, the backend renumbers the column.
- A new deal, or one moved by the edit form, goes to the top of its column.

**Late deals.** A deal is late when it's in an open stage and its close date is before today.

**A contact's organization.** It can't be changed while the contact is the main contact on any deal. The response lists those deals.

**Deleting.**

- An organization can't be deleted while it has contacts or deals.
- A contact can't be deleted while they're the main contact on any deal. Otherwise, deleting them also deletes their activities.
- Deleting a deal also deletes its activities and stage changes.
- Deleting an activity deletes only that activity.

A delete-check request says what a delete would do, or what's in the way, before the dialog opens.

**Follow-ups.** `done` can be true only when there's a follow-up date. Removing the follow-up date sets `done` back to false.

### 3.4 Dashboard figures

- **This month** is the calendar month that contains today. **Last month** is the one before it.
- **Revenue won** in a period is the sum of the values of the Won deals whose close date falls in that period. **Deals won** is how many there are.
- **Open pipeline** is the total value of the deals in open stages, and how many there are.
- **Expected revenue** is the sum of value × probability ÷ 100 over the open deals, rounded to whole dollars at the end.
- **The 12 months** in the charts are the 11 months before this one, and this one so far.
- **Pipeline by stage** gives each open stage's number of deals, total value and expected revenue.
- **The funnel** covers the deals created in the last 12 months:
  - A deal's furthest stage is the latest open stage, or Won, that it has ever been in. It comes from the deal's stage changes and its current stage.
  - Lost doesn't count as a stage reached. A deal that has only ever been Lost counts as reaching New.
  - The value reaching a stage is the total value of the deals whose furthest stage is that stage or a later one.
  - The share that carried on is each stage's value divided by the value of the stage before it.
- **Open follow-ups** are the activities that have a follow-up date and aren't done. They're ordered by:
  1. overdue, oldest date first
  2. due today
  3. upcoming, soonest first

  Ties are ordered by when the activity happened.
- **Recent activity** is the 10 newest of the activities that have already happened, and of the stage changes.

### 3.5 API

The API sends JSON over HTTP, under `/api`. List requests take these parameters, and return `{items, total, page, page_size}`:

- `q`, the search text
- `sort`
- `order`: `asc` or `desc`
- `page`
- `page_size`: 50 by default, 100 at most

| Request | What it does |
|---|---|
| `GET /api/health` | Says the backend is up. The dev script waits for this. |
| `GET /api/dashboard` | Everything on the dashboard except the follow-up list |
| `GET /api/follow-ups?offset&limit` | Open follow-ups in dashboard order, with the overdue, due today and upcoming counts |
| `GET /api/search?q` | Up to five matching organizations, contacts and deals, with how many match in all |
| `GET /api/organizations` | The organizations table. Sorts by `name`, `industry`, `website`, `contacts`, `open_deals` or `open_value`. |
| `POST /api/organizations` | Adds an organization |
| `GET /api/organizations/{id}` | One organization, with its contacts, deals and totals |
| `PATCH /api/organizations/{id}` | Changes an organization |
| `GET /api/organizations/{id}/delete-check` | What deleting it would do, or what's in the way |
| `DELETE /api/organizations/{id}` | Deletes it, or answers 409 with what's in the way |
| `GET /api/contacts` | The contacts table. Filters by `status`, and by `organization_id` for the main contact picker. Sorts by `name`, `status`, `organization`, `job_title`, `email` or `phone`. |
| `POST`, `GET`, `PATCH`, `DELETE /api/contacts[/{id}]` | As for organizations. `PATCH` answers 409 when CON-5 applies. |
| `GET /api/contacts/{id}/delete-check` | What deleting the contact would do, or what's in the way |
| `GET /api/contacts/{id}/timeline?offset&limit` | The contact's timeline (CON-3) |
| `GET /api/deals` | The deals table. Filters by `all`, `open`, `late` or a stage. Sorts by `name`, `organization`, `contact`, `stage` (in stage order), `value`, `probability` or `close_date`. |
| `POST`, `GET`, `PATCH`, `DELETE /api/deals[/{id}]` | As for organizations. `PATCH` applies the stage rules when the stage changes. |
| `GET /api/deals/{id}/delete-check` | What deleting the deal would do |
| `GET /api/deals/{id}/timeline?offset&limit` | The deal's timeline |
| `POST /api/deals/{id}/move` | Moves a deal on the board, given `{stage, after_id, lost_reason}`. Returns the deal and any contact who became a customer. |
| `GET /api/pipeline` | The board: today's date, each column's cards and totals, and the open totals |
| `POST /api/activities` | Logs an activity on a contact or a deal |
| `PATCH /api/activities/{id}` | Changes an activity, or marks it done or not done |
| `DELETE /api/activities/{id}` | Deletes an activity |

**Errors.** Each error answer has a `detail`:

- 404 when a record doesn't exist.
- 409 when something is in the way. It adds `blockers`: the records in the way, each with its kind, ID and name.
- 422 when the input isn't valid. It adds `errors`, keyed by field, in plain words ready to show, such as "Choose a main contact from Northfield Freight".

**Resetting test data.** When the backend runs with `ACCOUNTABLE_TEST_MODE=1`, it also offers `POST /api/test/reset` for the end-to-end tests. In normal use, this request doesn't exist.

### 3.6 Screens

**The app shell**

- **Sidebar.** The sidebar holds the Accountable wordmark and the navigation, under a "Sales" heading so later modules have room beside it. The links are Dashboard, Pipeline, Deals, Contacts and Organizations, and the current page is marked.
- **Top bar.** The top bar holds the search field (SRCH) and the "New deal" button, on every screen.
- **Page title.** Each page starts with its title, the page's only top-level heading. The page's other main actions sit beside it, such as "New contact".
- **Navigation help.**
  - A "Skip to main content" link comes first.
  - The browser tab shows titles such as "Deals · Accountable".
  - After moving to another page, focus goes to the new page's title.
- **Narrow screens.** Below 1,024 pixels wide, the sidebar folds into a Menu button in the top bar.

| Address | Screen |
|---|---|
| `/` | Dashboard |
| `/pipeline` | Pipeline |
| `/deals`, `/deals/:id` | The deals table, a deal's page |
| `/contacts`, `/contacts/:id` | The contacts table, a contact's page |
| `/organizations`, `/organizations/:id` | The organizations table, an organization's page |
| Anything else | "Page not found", with a link to the dashboard |

**Dashboard**

The dashboard shows:

- the headline figures (DASH-1)
- the follow-ups (DASH-6)
- revenue won by month as a line, and deals won by month as bars, sharing the same months
- the open pipeline by stage
- the sales funnel
- recent activity

The chosen mockup sets the arrangement (section 4), with one rule: on a 1,440 by 900 screen, the headline figures and the top of the follow-up list are visible without scrolling. The date, such as "Thursday, December 3", follows the page title in Instrument Serif.

**Pipeline**

- **Header.** The page title, and the open totals: the open pipeline, its expected revenue and the number of open deals. "New deal" is the button in the top bar.
- **Columns.**
  - There are six columns, side by side.
  - On a 1,440-pixel-wide screen, all six fit. On narrower screens, the board scrolls sideways inside its own area.
  - Each column's heading shows:
    - the stage name with its color dot
    - the number of deals and their total value
    - for open stages, the expected revenue
    - for Won and Lost, the words "Last 30 days"
  - An empty column says "No deals" and keeps its "Add deal" button.
- **Cards.**
  - A card shows the deal's name as a link, its organization, value and close date, and the Late badge when it's late.
  - Each card has a drag handle named "Move [deal name]".
  - Each card has a More button (⋯) with: Move to (a submenu of the other stages), Move up, Move down, Edit and Delete.
  - With the mouse, the whole card can be dragged. A small movement threshold keeps clicks on the link and the button working.
- **Dragging with a mouse.** While a card is dragged, it lifts with a shadow, a gap shows where it will land, and the column under it is highlighted.
- **Dragging with the keyboard.** Space or Enter picks a card up, the arrow keys move it, Space or Enter drops it, and Escape cancels. Each step is announced, for example:
  - "Picked up Northfield renewal, in Proposal, position 2 of 6."
  - "Northfield renewal is over Negotiation, position 1 of 4."
  - "Dropped Northfield renewal in Negotiation."
- **Dropping into Lost.** This opens the reason dialog, with radio buttons and the buttons "Mark as lost" and "Cancel".
- **Dropping into Won.** A message says, for example, "Northfield renewal won. Dana Whitfield is now a customer."

**The three tables**

- **Header.** The page title, with a "New organization" or "New contact" button beside it. The Deals page uses the "New deal" button in the top bar.
- **Toolbar.** The search box, and the status or stage filter where there is one.
- **The table.**
  - Each row's name links to the record's page.
  - Each row has Edit and Delete icon buttons, with names such as "Edit Northfield renewal".
  - Money and numbers are right-aligned, in JetBrains Mono.
  - Stages and statuses show as badges, and the Late badge sits beside a late deal's close date.
- **Footer.** Page controls, with the count of rows.

**Record pages**

Each record page has the following, with its own panels described below:

- a link back to its table, above the title
- the record's name as the title, with its badges
- the actions Edit and Delete

The panels for each kind of record:

- **Organization:**
  - Its details: the industry, the notes, and the website, which opens in a new tab and says so.
  - Two figures: the open pipeline, with the number of open deals, and the revenue won to date.
  - A list of its contacts, showing each one's name, job title, status and email, with "Add contact".
  - A list of its deals, showing each one's name, stage, value and close date, with "Add deal". Open deals come first, by close date, then closed deals, newest first.
- **Contact:**
  - Their details: status, organization, job title, email and phone.
  - The deals they're the main contact for, with "New deal".
  - Their timeline, with the activity form at the top.
- **Deal:**
  - Its details: stage, value, probability, expected revenue, close date (or "Closed on" for a closed deal), lost reason, organization and main contact.
  - Its timeline, with the activity form at the top.

**Timeline entries**

- **Each entry** has an icon for its kind (note, call, email or stage change), what happened and when it happened.
- **On a contact's timeline,** an entry from one of their deals is marked with the deal's name, as a link.
- **A follow-up** shows "Follow up by Dec 8" and a Done checkbox.
- **Activities** have a menu with Edit and Delete. Stage changes don't.

**Forms**

- **How forms work:**
  - Adding and editing happen in dialogs. Labels sit above the fields, and required fields say "(required)".
  - Each error appears in words under its field, and focus goes to the first one.
  - Escape or Cancel closes the dialog.
  - After saving, a message confirms it, such as "Deal added.", with a link to open the record when it was added from a table.
- **The deal form:**
  - **Organization:** a combobox that searches as you type.
  - **Main contact:** a combobox of that organization's contacts, unavailable until an organization is chosen.
  - **Stage:** a select.
  - **Value:** a number field shown in US dollars.
  - **Probability:** a number field with "%". It's filled in from the stage, and can't be changed for Won or Lost.
  - **Close date:** a date field, labeled "Expected close date" for open stages and "Close date" for Won and Lost. It defaults to 30 days from today, or to today for Won and Lost.
  - **Lost reason:** radio buttons, shown when the stage is Lost.
- **The contact form:** status is a choice of Lead, Qualified and Customer, and the organization is a combobox. When the form is opened from an organization's or contact's page, the linked records are already filled in.
- **The activity form:**
  - **Type:** Note, Call or Email.
  - **Description.**
  - **When it happened:** a date and time, now by default.
  - **Follow-up date:** optional.
  - **The button** says "Log note", "Log call" or "Log email".

**Search**

- Typing in the top bar's search field opens a list of results below it, grouped by kind.
- The arrow keys move through the list, Enter opens a result and Escape closes the list.
- A group with more than five matches ends with "Show all 23 contacts", for example.
- No matches shows "Nothing matches "zyx"."

**Loading, errors and messages**

- **While loading,** placeholders the same shape as the content hold its place, so nothing jumps.
- **If the backend stops answering,** a banner says "Accountable's server isn't responding. Check that npm run dev is still running, then try again.", with a Try again button.
- **Form errors** show the server's own words in the form.
- **Messages after an action,** such as "Deal saved.", are announced politely and stay at least five seconds, longer while hovered or focused. They're never the only way to reach anything.

### 3.7 Visual design

The brand skill is the source. This section applies it and adds the shades that accessibility needs (concern 1).

**Surfaces and shape**

- **Surfaces.** The page background is `#F0F4F5`. Panels, cards, dialogs and inputs are white.
- **Corners.** Panels and the headline tiles are rounded to 18 pixels with no outline. Cards are rounded to 12 pixels, buttons, inputs and the pipeline's column headings to 14, and badges fully.
- **Depth.** Panels sit flat on the page background. Pipeline cards have a soft shadow, which grows while a card is dragged.
- **What the brand rules out:**
  - No border on just one edge of a panel or card. Late deals get a badge, not a colored stripe.
  - No line under the top bar.
  - Gradients are used at most for a flat tint under the revenue line.
- **Spacing.** Spacing follows a 4-pixel grid: 8, 12, 16, 24 and 32. Panels have 24 pixels of padding and sit 24 pixels apart.

**Color tokens.** Colors are CSS variables named by role, so a dark mode can be added later without renaming anything.

| Token | Value | Use | Contrast |
|---|---|---|---|
| page | `#F0F4F5` | The page background | |
| surface | `#FFFFFF` | Panels, cards, dialogs and inputs | |
| ink | `#073B4C` Midnight | Text and icons | 12.1:1 on white, 10.9:1 on the page |
| ink-muted | `#456C79` | Secondary text and axis labels | 5.7:1 on white, 5.2:1 on the page |
| line | `#CDD8DB` Sea Mist | Dividers between rows, chart gridlines (decoration only) | |
| control | `#6A8994` | Borders of inputs, checkboxes and outlined buttons; the New stage and the Lead status | 3.7:1 on white, 3.4:1 on the page |
| focus | `#118AB2` Cerulean | A 2-pixel focus ring with a 2-pixel gap | 4.0:1 on white, 3.6:1 on the page |

**The brand colors and their shades.** Each brand color comes in four shades of the same hue:

- **Base:** the brand color itself, for fills and large areas with Midnight text.
- **Strong:** for lines, icons, dots and outlines.
- **Text:** for colored text, and for fills that carry white text.
- **Tint:** for badge backgrounds, with Midnight text.

| Color | Base | Strong | Text | Tint |
|---|---|---|---|---|
| Sea Green | `#06D6A0` (Midnight text 6.4:1) | `#009D75` | `#007D5C` | `#D7F8F0` |
| Marigold | `#FFC145` (Midnight text 7.5:1) | `#B48100` | `#8F6600` | `#FFF5E1` |
| Coral | `#F78C6B` (Midnight text 5.1:1) | `#D46D4D` | `#B34F30` | `#FEEDE7` |
| Cerulean | `#118AB2` | `#118AB2` | `#00779B` | `#D9ECF3` |
| Raspberry | `#EF476F` | `#EF476F` | `#D12557` | `#FCE2E8` |

The contrast of each shade, on both white and the page background:

- The strong shades reach 3.1:1 or more.
- The text shades reach 4.6:1 or more, and white text on them reaches 5.1:1.
- Midnight text on every tint, and on Sea Mist, reaches 8.3:1 or more.

**Where the colors go**

- **Buttons:**
  - Primary: Sea Green with Midnight text.
  - Secondary: white, with a `control` outline and Midnight text.
  - Destructive: `#D12557` with white text.
  - Icon buttons: no fill until hovered.
- **Links:** in running text, Cerulean text shade and underlined. Record names in tables and lists are in `ink`, underlined on hover and focus.
- **Late and Overdue:** a `#D12557` badge with white text, a clock icon and the word "Late" or "Overdue".
- **Change on last month:** shown in the Sea Green text shade with an up arrow when it's up, and in the Raspberry text shade with a down arrow when it's down.
- **Notices:** Cerulean tint with Midnight text and an info icon.

**Stage and status colors** (concern 3)

| Stage | Color | Fill | Mark | Badge |
|---|---|---|---|---|
| New | Slate | `#6A8994` | `#6A8994` | Sea Mist `#CDD8DB` |
| Qualified | Marigold | `#FFC145` | `#B48100` | `#FFF5E1` |
| Proposal | Cerulean | `#118AB2` | `#118AB2` | `#D9ECF3` |
| Negotiation | Coral | `#F78C6B` | `#D46D4D` | `#FEEDE7` |
| Won | Sea Green | `#06D6A0` | `#009D75` | `#D7F8F0` |
| Lost | Raspberry | `#EF476F` | `#EF476F` | `#FCE2E8` |

- **Statuses.** Contact statuses use the matching colors: Lead is Slate, Qualified is Marigold and Customer is Sea Green.
- **Badges.** A badge is a tint with Midnight text and a dot in the mark color, and the stage or status name is always written.
- **Checked for color blindness.** This order was checked with the dataviz skill's palette validator. No two neighboring stages are confused under common color blindness, except Negotiation and Won (ΔE 7 for deuteranopia), where the written stage names make the difference. The validator's other warnings are expected. The light base colors need the labels and table views that the charts already have, and Slate is meant to read as gray.

**Typography**

| Role | Font | Size and line height (px) | Weight |
|---|---|---|---|
| Page title | Instrument Sans | 30 / 38 | 600 |
| Panel title | Instrument Sans | 18 / 26 | 600 |
| Body | Instrument Sans | 15 / 22 | 400 |
| Tables, lists and form labels | Instrument Sans | 14 / 20 | 400; labels 500 |
| Small print and badges | Instrument Sans | 13 / 18 | 500 |
| Headline figures | JetBrains Mono | 36 / 44 | 500 |
| Totals in the pipeline's header | JetBrains Mono | 26 / 34 | 600 |
| Values on pipeline cards and in column headings | JetBrains Mono | 18 / 24 | 600 |
| Other money, counts, percentages and dates in tables, cards and charts | JetBrains Mono | as the text around them | 400 |
| Accent: a greeting, or a line in an empty state | Instrument Serif | 24 to 40 | 400 |

Sizes are set in rem, so the browser's text size setting works. Nothing is smaller than 12 pixels.

**Charts.** The charts follow the dataviz skill's method.

- **One axis.** Each chart shows one measure on one axis, so revenue and deal counts are separate charts. There's never a second y-axis.
- **Revenue won:**
  - A 2-pixel line in Sea Green strong (`#009D75`), over a flat Sea Green tint.
  - Points appear on hover and on focus.
  - This month's point is hollow and labeled "so far".
- **Deals won:** bars in Sea Green strong, with 4-pixel rounded tops and 2-pixel gaps.
- **Labels on these two charts.** Each is labeled with its latest value. With a single series, neither needs a legend.
- **Open pipeline by stage:** a horizontal bar per open stage in its stage fill. Beside each bar are its value, number of deals and expected revenue.
- **The funnel:**
  - Bars from New to Won, centered, and joined by gray connectors.
  - Each bar is in its stage fill.
  - Each bar shows its value, its number of deals and the share that carried on from the stage before.
- **Labels in general:**
  - Labels sit on the white panel, in `ink` or `ink-muted`, never in the series color.
  - Gridlines are Sea Mist, and axes stay in the background.
  - Axis figures are in JetBrains Mono at 12 pixels.
- **Tooltips.** Hovering over a point or bar, or focusing it from the keyboard, shows a tooltip with the exact figures.
- **For screen readers.** Each chart has an accessible name and a one-sentence summary, such as "Revenue won by month. Highest in October, $96,500." It also has a "Show as table" switch.
- **Short money.** Chart axes shorten money, such as $40K or $1.2M. Everywhere else it's shown in full.

**Formats**

- **Money:** US dollars, whole, with the $ sign, such as $12,500. Never a bare number.
- **Percentages:** 50%.
- **Counts:** 1,234.
- **Dates and times:** dates look like Dec 3, 2026, and times like 3:15 PM. Recent activity uses relative times: "Just now", "25 minutes ago", "Yesterday at 3:15 PM", then the date.

**Motion, icons and words**

- **Motion.** Hovers and dialogs animate for 150 to 200 milliseconds, and dropped cards slide into place. When the computer asks for reduced motion, nothing animates.
- **Icons.** Lucide icons, 16 to 20 pixels, with a 1.75-pixel stroke. Every icon-only button has a name and a tooltip.
- **Words.**
  - Use sentence case.
  - Buttons say what they do, such as "Add deal", "Save changes", "Delete contact" and "Mark done".
  - Messages are short and plain, such as "Deal saved." and "Choose an organization."
  - Never use exclamation marks.

### 3.8 Accessibility

How the design meets WCAG 2.2 AA (A11Y).

- **Structure:**
  - The page is marked as English (`lang="en"`).
  - Landmarks mark the banner, navigation and main content.
  - Each page has one top-level heading, with second-level headings for its panels.
  - A skip link comes first, and each screen has its own page title.
  - After navigation, focus moves to the new page's title, and the current page is marked in the navigation.
- **Keyboard:**
  - Every control is a real button, link or form control, in a sensible tab order.
  - Menus, comboboxes, dialogs and tables follow the WAI-ARIA patterns, as React Aria implements them.
  - Dialogs keep focus inside while open and give it back when they close.
  - Escape closes any popup.
- **Focus:** every focusable element gets a 2-pixel Cerulean ring with a 2-pixel gap. Bars that stay fixed on screen leave room, so the focused element is never hidden behind them (2.4.11).
- **Pipeline:**
  - dnd-kit provides keyboard dragging, with spoken announcements.
  - The Move menu is the alternative to dragging (2.5.7).
  - A card isn't a button itself. Its link, drag handle and menu button are separate controls, so no control sits inside another.
- **Shortcuts:** the only shortcut is Ctrl+K or ⌘K. There are no single-key shortcuts (2.1.4).
- **Tables:**
  - Each table is a real table, with column headings.
  - The sort buttons sit inside the headings, which report the sort order to screen readers.
  - After a search or filter, the number of results is announced.
- **Forms:**
  - Every field has a visible label, and required fields say so in words.
  - Each error is in words next to its field, linked to the field.
  - Focus goes to the first problem.
- **Spoken updates:** saves, moves, deletes and errors are announced politely through the message area, and dnd-kit announces each dragging step.
- **Charts:** each chart is SVG, with an accessible name, a summary and a table view. Recharts' accessibility layer lets the keyboard reach the tooltips.
- **Contrast and color:** the tokens in 3.7. Color is never the only signal (A11Y-5).
- **Zoom and reflow:**
  - The layout uses rem units and flexible grids.
  - At 320 pixels wide, the sidebar becomes a menu and panels and form fields stack. Only the tables and the board scroll sideways, inside their own area.
  - Text spacing can be increased without anything being cut off (1.4.12).
- **Targets:** everything you can click or tap is at least 24 by 24 pixels, and icon buttons are 32 by 32 (2.5.8).
- **Motion:** the app respects the computer's reduced-motion setting.
- **Checks:**
  - The end-to-end tests run axe on every screen and dialog, and do the main tasks with the keyboard alone.
  - The final hands-on check includes a pass with a screen reader: VoiceOver on a Mac or NVDA on Windows.

### 3.9 Performance

- **Tables:** search, sort and paging all happen in the database.
  - Search uses SQL `LIKE`. Scanning a few thousand rows takes SQLite milliseconds.
  - Sorting uses `ORDER BY` with the indexes, and paging uses `LIMIT` and `OFFSET`.
  - `COUNT` gives the totals.
- **Search boxes:** a search box waits 200 milliseconds after the last key before it asks the server, and cancels any earlier request.
- **The dashboard:** a handful of aggregate queries calculate it. Target: under 200 milliseconds with the large dataset.
- **The board:**
  - One request loads it: all open deals, and the closed deals from the last 30 days. That's about 1,000 cards with the large dataset.
  - If dragging gets sluggish at that size, each column shows its first 100 cards, with a "Show more" button.
- **Timelines:** load 50 entries at a time.
- **Loading code:** the code is split by page, so the chart library loads only with the dashboard.
- **The performance test:** an end-to-end test loads the large dataset into its own database, then times page loads, searches and sorts in Chrome against the one-second budget.

### 3.10 Security

Accountable runs on one computer for one person, and is still careful:

- **Network:** the backend and frontend listen only on this computer (`127.0.0.1` and `localhost`).
- **Queries:** every query goes through SQLAlchemy Core with bound parameters, and none is built from strings.
- **Input:** the server checks every input with Pydantic, whatever the browser already checked.
- **Text:** React escapes all text, and text people type is never inserted as HTML.
- **Links:**
  - Websites must be http or https addresses. They open in a new tab, with `rel="noopener noreferrer"`.
  - Email and phone links are built only from values that passed validation.
- **Other sites:** the page makes no requests to them. There are no CDNs, no outside fonts and no analytics.
- **Test reset:** the reset request exists only in test mode.
- **Git:** `data/` and any `.env` file stay out of git.

### 3.11 Sample data

Code generates the sample data rather than reading it from a file, so its dates are always relative to the day it's loaded. A fixed random seed means the same day always gives the same data.

The sample business sells software subscriptions to other companies, on annual contracts.

- **36 organizations.**
  - They span eight industries: healthcare, logistics, retail, manufacturing, financial services, education, hospitality and professional services.
  - Their names are made up.
  - Websites use the reserved `.example` domain, and emails use each organization's domain.
  - Phone numbers are in the fictional 555-0100 to 555-0199 range.

  So nothing points to a real business or person.
- **110 contacts,** one to six per organization: about 45 leads, 25 qualified and 40 customers. Every main contact of a won deal is a customer.
- **120 deals,** each worth $5,000 to $80,000 in steps of $500, most between $10,000 and $35,000:
  - **Won:** 50 over the last 12 months, with at least two in every past month and a gentle rise. Six of them closed in the last 30 days, and at least one this month, dated today if need be.
  - **Lost:** 22 over the last 12 months, four of them in the last 30 days, using every lost reason.
  - **Open:** 48 in all.
    - 14 New, 12 Qualified, 12 Proposal and 10 Negotiation.
    - Their expected close dates spread over the next five months.
    - Six of them are late, by 2 to 40 days.
  - **History:** every deal has stage changes that trace its path to its current stage, a few days apart, so the timelines and the funnel look real.
  - **Probabilities:** a few are set by hand.
  - **Positions:** each column starts in a sensible order.
- **450 activities.**
  - Notes, calls and emails, logged on both contacts and deals.
  - They're spread over the last 12 months and busier in recent weeks.
  - 25 follow-ups are open: 6 overdue by 1 to 14 days, 3 due today and 16 due in the next three weeks.
  - 40 older follow-ups are done.

**The large dataset (PERF-2)**

- 1,000 organizations, 5,000 contacts, 2,000 deals (about 800 of them open) and 20,000 activities.
- Faker generates it, with a fixed seed, under the same rules.
- It loads in a few seconds.

### 3.12 Commands, settings and tests

The npm scripts sit at the root and run Node scripts in `scripts/`, so they behave the same on every system.

**`npm run dev`**

1. Installs anything missing: `npm install`, then `uv sync`, which also fetches Python 3.12.
2. Starts the backend on `127.0.0.1:8000` and the frontend on `localhost:5173`.
3. Waits until both answer, then prints "Accountable is running at http://localhost:5173".

Ctrl+C stops both. If a port is taken, it says which one and stops.

**`npm run seed`**

- It asks: "This replaces all your Accountable data with the sample data. Your current data can't be recovered. Type yes to continue:".
  - Only "yes" goes ahead. Anything else changes nothing.
  - With no terminal to ask in, it refuses unless it's given `--yes`.
- Options:
  - `npm run seed -- --yes` skips the question.
  - `npm run seed -- --large` loads the large dataset instead.
- It empties and refills the tables without deleting the database file. That means it works while the app is running (refresh the page afterwards), and on Windows, where an open database file can't be deleted.

**`npm test`**

It runs, in turn, and fails if any test fails:

1. the frontend unit tests, with Vitest
2. the backend tests, with pytest through uv
3. the end-to-end tests, with Playwright and the installed Google Chrome

**Settings.** These are environment variables, all optional:

- `ACCOUNTABLE_DB`: the database file
- `ACCOUNTABLE_TODAY`: fixes today's date, for tests
- `ACCOUNTABLE_TEST_MODE`: turns on the reset request
- the backend and frontend ports

**Tests.** `docs/plan.md` will list them in detail.

- **Backend (pytest):**
  - every rule in 3.3 and 3.4
  - each request's successes and errors
  - the sample data's promises, such as every stage present, late deals, overdue follow-ups and wins in the last 30 days
  - timings with the large dataset

  Each test gets a fresh database in a temporary folder.
- **Frontend (Vitest with Testing Library):**
  - formatting of money and dates
  - the board's totals as cards move
  - filters and sorting kept in the address
  - the form rules: the main contact limited to the organization, the probability following the stage, and the lost reason
- **End to end (Playwright, in `e2e/`).** The tests start their own backend and frontend, on other ports and with their own database. So they run even while the app is open, never touch your data, and reset their data between tests. They cover:
  - each success criterion
  - axe on every screen and dialog
  - moving deals with the keyboard alone
  - changes kept after a reload
  - the fonts, with all requests to other sites blocked
  - timings with the large dataset

  Any error in the browser's console fails the test.
- **The hands-on check.** Last comes the check in success criterion 10, including a pass with a screen reader.

## 4. Chosen look

**Mockup C, Scoreboard**, chosen on December 3, 2026: `docs/mockups/c-scoreboard.html`, with its screenshot `c-scoreboard.png` beside it. Mockups A (Ledger) and B (Workbench) stay in the folder for reference.

Where the mockup and the spec differ, the spec wins. 3.6 and 3.7 now carry the mockup's top bar, corners and type sizes, and this section records the rest of what the mockup settles.

**Why C.** It was the preferred look of the three. Compared with A and B, it:

- puts the four headline figures first and largest, on the brand's colors in the brand's order
- keeps the follow-ups beside the charts, so the overdue ones are in view without scrolling
- heads each pipeline column with its stage's tint, so the stage stays clear far down a column
- marks a win: the card lands highlighted in Won, and a message confirms it

**What it settles**

- **Sidebar.** On the page background, with no panel of its own. The current page is a Sea Green block with Midnight text.
- **Top bar.** The search field at the left and "New deal" at the right. The page title comes below them. On the dashboard, the date follows the title in Instrument Serif, in `ink-muted`.
- **Headline figures.**
  - Four tiles in a row, filled in the brand's order: Sea Green, Marigold and Coral with Midnight text, then Cerulean's text shade `#00779B` with white text (5.1:1).
  - Each tile shows its label, its figure, and one line under the figure.
  - The change on last month sits on a small white pill, because its colored text would fail contrast on the tile. Raspberry's text shade on Sea Green is only 2.7:1.
- **Dashboard arrangement.**
  - Under the tiles, the follow-ups take the left five-twelfths of the width.
  - The right seven-twelfths hold, from the top: won by month, the open pipeline by stage, and the funnel.
  - Won by month is one panel, with the revenue line above the deal bars, sharing one set of months. Its Table button shows both measures.
  - Recent activity spans the full width below, in two columns, newest first down each column.
- **The funnel.** Centered bars, joined by gray connectors.
- **Pipeline header.** The title at the left, and the three open totals at the right as labeled figures.
- **Pipeline columns.**
  - Each heading is a rounded block in its stage's badge tint (3.7), with Midnight text.
  - It holds the stage name and dot, the number of deals, an "Add deal" button, the total, and the expected revenue or "Last 30 days".
  - The cards sit under it on the page background, with no panel behind the column.
- **Cards.** White, with the drag handle and the More button at the top right. A card just dropped into Won is outlined in Sea Green strong on the Won tint, and the message appears at the bottom right of the screen.
- **Narrow screens** (A11Y-6). The tiles go two by two, then one per row. The follow-ups come before the charts, and recent activity becomes one column.

**Where the spec wins**

- **Targets.** Icon buttons are 32 by 32 pixels (3.8). The mockup draws the card buttons at 24 pixels, and the add and close buttons at 28. In the app, the icons can stay that size inside 32-pixel targets.
- **Data.** The mockup's numbers are samples. The app shows the seed data (3.11).

## 5. Not in the MVP

As `docs/intent.md` lists:

- sign-in, user accounts or several users
- a dark mode, or a layout designed for phones (the narrow layout in A11Y-6 is for zoom)
- browsers other than Google Chrome
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags or custom fields
- changing the pipeline stages
- importing or exporting data

This spec also leaves out:

- undo
- actions on several records at once
- a timeline for organizations
- attachments
- backups of the data
