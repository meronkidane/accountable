# Organizations, contacts and deals

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Tables

- **T1.** Organizations, Contacts and Deals each have a search box, sortable column headings, an Add button, and Edit and Delete on every row. Clicking or tapping a row opens the record. In the compact layout each table becomes a list, following T10, with the same search, sorting, Add, Edit and Delete.
- **T2.** Search updates as you type, ignores case, and matches any text column.
- **T3.** Clicking a heading sorts ascending, then descending. Blank values sort last either way.
- **T4.** Search, sort, filter and page stay in the address, so coming back from a record returns to the same view, and turning the device or resizing the window keeps them, following [N15](shell.md#requirements).
- **T5.** Tables show 50 rows a page. Search and sort cover every row, not just the current page.
- **T6.** Contacts has a status filter (All, Lead, Qualified, Customer) showing a count for each. It works together with search.
- **T7.** An empty table invites the first record. A search with no matches says so and offers to clear the search.

| Table | Columns | Default sort |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value, Last activity | Name |
| Contacts | Name, Organization, Job title, Email, Phone, Status, Last activity | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Close date, earliest first |

- **T8.** A late deal shows a Late chip beside its close date in the Deals table.
- **T9.** Last activity is the date of the newest entry on that record's timeline.
- **T10.** In the compact layout, each table is a list of the records on the current page, each item showing what matters most:

| List | Each item shows |
|---|---|
| Organizations | Name, industry |
| Contacts | Name, organization, status chip |
| Deals | Name, organization, stage chip, value, close date, and a Late chip and the late tint for a late deal |

  Tapping an item opens the record. Each item has a More button that opens a menu with Edit and Delete. A Sort button over the list offers every column the table can sort by, the ones the list doesn't show included, and the current one is marked with its direction. Choosing the current column again reverses it. The status filter on Contacts stays above the list, as four buttons that wrap onto a second line if they don't fit.
- **T11.** In the medium layout the tables stay tables, showing these columns, with Edit and Delete at the end of each row as in the wide layout:

| Table | Medium layout columns | Left out |
|---|---|---|
| Organizations | Name, Industry, Open deals, Open value | Website, Contacts, Last activity |
| Contacts | Name, Organization, Email, Status | Job title, Phone, Last activity |
| Deals | Name, Organization, Stage, Value, Close date | Main contact, Probability, Expected revenue |

  The wide layout shows every column. Search still matches every text column, shown or not, and a sort on a column the table isn't showing stays in force. Anything a list or table leaves out is on the record's own page.

## Adding and editing

- **F1.** Add and Edit open the same form in a dialog, which fills the screen in the compact layout, following F12. The Add buttons on an organization's page, a contact's page and a pipeline column fill in what they already know.
- **F2.** Errors appear beside the field, in plain words such as "Enter a name".

| Record | Required | Other fields | Defaults |
|---|---|---|---|
| Organization | Name | Website, Industry, Notes | |
| Contact | Name, Organization | Email, Phone, Job title, Status | Status: Lead |
| Deal | Name, Organization, Main contact, Stage, Value, Close date | Probability | Stage: New, or the column's stage. Probability: the stage's usual one. Close date: today, if added at Won or Lost. |
| Activity | Type, Description, When, and the contact or deal it relates to | Follow-up date, Done | Type: Note. When: now. |

- **F3.** Organization and contact pickers can be searched. If nothing matches, they offer to add the record in a second dialog, then select it.
- **F4.** In the deal form, choosing an organization narrows the main contact list to that organization's contacts. Choosing a contact first fills in their organization.
- **F5.** A blank link shows as "None" and can stay blank when the record is saved. A link that's set can be changed but not cleared.
- **F6.** Email must look like an email address if given. Website must be an `http` or `https` address, and `https://` is added if it's left off. Value must be a whole number of dollars, zero or more. Probability must be a whole number from 0 to 100.
- **F7.** The close date of a won or lost deal can't be in the future. An open deal's close date can be any date.
- **F8.** Changing the stage in the deal form shows the new probability, and the new close date for Won or Lost, straight away. Both can be overtyped before saving, and what's shown is what's saved.
- **F9.** Two records can share a name.
- **F10.** A save or delete happens once, however quickly its button is pressed. If it fails, the dialog stays open with what was typed, and says so.
- **F11.** A form that can't read the lists it needs closes and says so, rather than opening with an empty picker.
- **F12.** In the compact layout a form fills the screen, in a single column. Its title and a Cancel button sit at the top, and its Save button stays at the foot of the screen, above the keyboard when the keyboard is up. The field being typed in scrolls into view above the keyboard, so it and Save can both be reached while typing. The record pickers open over the whole screen too, with their search box at the top. A picker's second dialog for adding a record opens over the first and returns to it. In the medium and wide layouts forms stay dialogs, in one column when the dialog is narrower than two would need.
- **F13.** Each field brings up the keyboard that suits it on a phone or tablet: Email the email keyboard, Phone the phone keypad, Value and Probability the number keypad, and Website the web address keyboard. Names, descriptions and notes start with a capital. Dates and times keep the pickers they have in every layout.
- **F14.** A form keeps what's been typed, its errors and its scroll place when the device turns or the window is resized, following [N15](shell.md#requirements), including when that moves it between a full-screen form and a dialog.

## Deleting

- **D1.** Delete always asks first, in a dialog that names the record, gives the real counts and says it can't be undone. An activity is named by its description. If the counts can't be read, the dialog says so and won't delete.

| Deleting | What the dialog says happens |
|---|---|
| Organization | Its contacts and deals stay and are left with no organization |
| Contact | Their deals stay and are left with no main contact. Activities logged on the contact are deleted. |
| Deal | Its activities and stage-change entries are deleted. If it was won, its revenue leaves the dashboard. |
| Activity | It's removed from every timeline and from the dashboard |

- **D2.** Won deals stay on the dashboard after their organization or contact is deleted.
- **D3.** Activities logged on a deal stay when that deal's main contact is deleted, because they belong to the deal.
- **D4.** The whole warning is readable in every layout, and the dialog scrolls rather than cutting any of it off. In the compact layout the dialog spans the window less 16px either side, and its two buttons sit one above the other at full width, Delete above Cancel, 16px apart. In every layout, Cancel has the focus when the dialog opens.

## Record pages

- **R1.** An organization's page shows its details and notes, its contacts, its deals and the combined timeline. It has Add contact and Add deal buttons.
- **R2.** A contact's page shows their details, status and organization, the deals where they're the main contact, and their timeline. It has an Add deal button.
- **R3.** A deal's page shows its details, stage, value, probability, expected revenue, close date, organization and main contact, a Late chip if late, and its timeline.
- **R4.** Each page has Edit and Delete. After a delete, the app returns to the section's table.
- **R5.** The contacts and deals listed on these pages are short linked lists, not tables, so T1 doesn't apply to them.
- **R6.** Each page's details end with who added the record and when, and who last changed it and when, following [U9](people.md#requirements).
- **R7.** In the compact layout a record page is one column: the details, then the linked contacts and deals, then the timeline. Edit and Delete move into a More menu beside the page title.
- **R8.** On a contact's or deal's page in the compact layout, a Log activity button stays at the foot of the screen, above the bottom bar, wherever the page is scrolled to, so logging an activity never means scrolling past the timeline. An organization's page keeps Add contact and Add deal in its details panel.
- **R9.** In every layout, a contact's phone number on their page is a `tel:` link, with only its digits and a leading `+`, and their email address is a `mailto:` link, so tapping one starts a call or an email in the device's own apps. The contacts table shows both as plain text, because a tap on a row opens the contact.

## Screens

### Tables

A page title with the Add button beside it, then the search box, then the table on a panel. Rows are separated by space and a hover tint, not lines. Row height is 44px. Edit and Delete are icon buttons at the end of each row, always visible, with labels for screen readers.

On a touch screen, rows are 48px tall and Edit and Delete each have a 44px tap area.

In the compact layout, the page title and the Add button share the first line, then the search box across the width, then the Sort button, and on Contacts the status filter. The list sits on one panel, its items separated by space, not lines. An item is two lines: the name in body text with its chips on the right, and the rest in muted ink, the deal's value and close date in JetBrains Mono. A late deal's item has the Late chip and the pale Raspberry tint across the whole item, never a colored edge. The More button is at the end of each item, with a 44px tap area. Paging sits under the list as Previous and Next with the page number between them.

In the medium layout the tables keep the wide layout's look with the columns in T11, and a name too long for its column is cut off with an ellipsis, with the full name on the record's page.

### Record pages

Two columns of panels on the page background. The left, narrower one holds the details, ending with who added and last changed the record, plus the linked contacts and deals. The right one holds the timeline, as the main thing on the page, with Log activity at its top. Each timeline entry has a round colored icon showing its type.

In the medium layout, the details panel and the linked contacts and deals sit side by side, and the timeline runs the full width under them.

In the compact layout, the panels stack in one column, as R7 says. The Log activity button at the foot is a Primary button across the width, floating above the bottom bar with the page background's space around it, and the page leaves room under the timeline so the button never covers its last entry.
