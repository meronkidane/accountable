# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and every follow-up not yet done, coming up or overdue, with the overdue ones first and a way to mark each one done. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals, and to add a new contact or deal already linked to it.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization, the deals they're the main contact for, and a timeline of everything that has happened with them: the activities logged on them, plus the activities and stage changes of their deals, each marked with the deal's name. A new deal with them can be added from there.
- **Deals**: the potential sales, with each one's stage, value and close date, and a filter by stage that can also show just the open deals or just the late ones. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. The Won and Lost columns show only the deals closed in the last 30 days; older closed deals are in the Deals table. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. A search on every screen finds any organization, contact or deal.

Deleting asks first, and says what will happen to the records linked to the one being deleted. An organization can't be deleted while it still has contacts or deals, and a contact can't be deleted while they're the main contact on a deal: the dialog lists the records in the way, so they can be moved or deleted first. Deleting a contact or a deal also deletes the activities logged on it.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done, there or in its timeline. Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself.

When a deal is won or lost, its close date becomes that day, and it can still be edited afterwards. Moving a deal to Lost asks why it was lost: price, timing, competitor, no decision or other. When a deal is won, its main contact becomes a customer if they aren't one already; their status can still be changed by hand.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to, and a status (lead, qualified or customer). Every contact belongs to an organization. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization it is with and its main contact there, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, its expected or actual close date, and for a lost deal, why it was lost. Every deal has an organization and a main contact, who belongs to that organization. Each stage has a usual probability of close: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%. A deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. The sample business sells software subscriptions to other companies, on annual contracts typically worth $5,000 to $80,000 each. The data has organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, some of them in the last 30 days, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue. Its dates are set relative to the day the data is loaded, so "overdue", "due soon" and "the months ahead" stay true after every reset.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen. The brand fonts come with the app instead of loading from Google Fonts, so it looks right with no internet connection.

## Affected users and systems

- One salesperson at a small business that sells software subscriptions to other companies, using Accountable on their own computer every day. They aren't technical: they install Node and uv once by following the documentation, and from then on they only need the one command. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows. Node and uv are installed once beforehand, as the documentation describes; the command fetches everything else it needs on its first run, and after that Accountable needs no internet connection to use.
- It works in Google Chrome on Mac, Linux and Windows.
- It meets WCAG 2.2 AA: everything can be done with a keyboard or a screen reader, text has enough contrast to read easily, and a deal can be moved to another stage using only the keyboard.
- It stays quick with a few thousand records, about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities: every screen, search and sort responds within about a second.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch. It asks for confirmation in the terminal first, and keeps no copy of the data it replaces.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; browsers other than Google Chrome; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical, with Node and uv installed as the documentation describes, can start Accountable with the one documented command, open it in Google Chrome and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. A contact or deal can't be saved without an organization, nor a deal without a main contact from that organization. Deleting asks first. An organization can't be deleted while it has contacts or deals, nor a contact while they're a deal's main contact. The reset command asks first, then brings back the sample data.
3. Contacts can be filtered by status, and deals by stage or to just the open or late ones. Each record's page shows the records it's linked to, and a contact or deal added from an organization's page, or a deal added from a contact's page, starts linked to it. The search on every screen finds any organization, contact or deal.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. A deal moved to Won or Lost gets that day as its close date and shows in that column for 30 days. Moving one to Lost asks for the reason, and moving one to Won makes its main contact a customer.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. A contact's timeline also shows the activities and stage changes of the deals they're the main contact for. Every open follow-up shows on the dashboard as upcoming or overdue, overdue first, until it's marked done there or in its timeline.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up. A deal won today counts in this month's figures.
7. Every screen is sharp, modern and professional, and follows the brand, fonts included, even with no internet connection. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Every screen meets WCAG 2.2 AA. An automated accessibility check finds no problems on any screen, and every action above, including moving a deal to another stage, can be done with the keyboard alone.
9. With a few thousand records loaded (about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities), every screen, search and sort responds within about a second.
10. Before it's called done, someone has used it end to end in Google Chrome, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
