# Intent: Accountable on every screen

## Problem

Accountable was designed for a laptop or desktop screen. But a salesperson's day isn't all spent at a desk: they check a contact before walking into a meeting, log a call straight after it and look at the pipeline from the sofa. Accountable's wide tables, its six-column board and dragging with a mouse don't suit a phone or tablet, or a narrow window beside an inbox.

## Proposed outcome

Every screen and every action in Accountable works well on phones, tablets, laptops and large monitors. It's the same app with the same data and the same rules, and the layout adapts to the space available. On a phone it should feel designed for a phone, not like a shrunken desktop page. On a laptop it stays as good as it is today.

This takes "a layout for phones" off the spec's list of what isn't in Accountable yet, and replaces decision 6, Chrome only, with the browsers listed under [Constraints](#constraints). Everything else in the spec still holds, including sign-in, the shared data and the light, dark and System themes.

### Three layouts

| Layout | Width of the window | Typical screens |
|---|---|---|
| Compact | 320 to 767 px | Phones held upright, narrow desktop windows |
| Medium | 768 to 1023 px | Tablets held upright, large phones on their side, half-screen windows |
| Wide | 1024 px and up | Tablets on their side, laptops, desktop monitors |

The width of the window decides the layout, not the kind of device. Every width in between works too, not only the typical ones. On very large monitors, the content uses the extra space sensibly instead of stretching until it's hard to read.

### Every screen

- **Navigation**: in the compact layout, a bar at the bottom of the screen holds all five sections, within reach of a thumb. In the medium layout, the navigation shrinks to leave more room for the content. In the wide layout, it stays as it is today. The top bar's search and the menu under your initials stay within reach in every layout.
- **Sign-in**: the sign-in page suits every layout. Its email field brings up the email keyboard, and the browser or phone can fill in a saved password.
- **Light and dark**: every layout works in light, dark and System, and turning the device's own dark mode on or off works as it does today.
- **Touch and mouse**: everything works with either, in every layout. Nothing depends on hovering: whatever appears on hover, such as a chart's figures, also appears on a tap.
- **Forms**: in the compact layout, a form fills the screen, in a single column. Each field brings up the right keyboard (email, phone or number), and the field being typed in and the Save button can both be reached while the keyboard is open.
- **Delete warnings**: the full warning about linked records is readable on every screen, with the buttons far enough apart not to be mixed up.
- **Turning or resizing**: turning the device or resizing the window keeps the user on the same record, with the same search, filter and sorting, and anything half-typed in a form is still there.

### Five sections

- **Dashboard**: in the compact layout, everything stacks in one column, with the headline figures and the follow-ups first, then the charts and recent activity. Charts are redrawn for the space, with readable labels, rather than scaled down. It's still visually stunning. A follow-up can be marked done with one tap.
- **Organizations, Contacts and Deals**: in the compact layout, each table becomes a list that shows what matters most about each record:
  - Organization: name and industry.
  - Contact: name, organization and status.
  - Deal: name, organization, stage, value and close date, with late deals standing out.

  Search, sorting by the same columns, the status filter, and adding, editing and deleting are all still there. In the medium layout the tables stay tables, and the less important columns can be hidden. Anything hidden from a list or table is on the record's own page.
- **Record pages**: in the compact layout, the details come first, then the linked records and the timeline. Logging an activity is always within reach, without scrolling to the end of a long timeline. Tapping a phone number starts a call and tapping an email address starts an email, using the device's own apps.
- **Pipeline**: in the compact layout, the board shows one stage at a time, with the edge of the next one in view. Swipe sideways, or tap a stage's name, to change stage. In the medium layout, several columns show at once and the board scrolls sideways. The board's totals and the current column's totals stay in view.

### Moving a deal by touch

- Press and hold a card to pick it up, then drag it anywhere in its column, or to the edge of the screen to reach another stage. It stays where it's dropped, as it does with a mouse.
- Scrolling or swiping across the board never moves a card by accident.
- Each card also has a menu to move it without dragging: to another stage, where it lands at the top of the column, or up or down in its own column. The menu is there in every layout, and works with a keyboard too.
- However a deal is moved, the same things happen as today: its probability, close date, timeline entry, main contact's status and the totals all follow the MVP's rules.

### Trying it on a real phone

Accountable is already deployed to Render with sign-in, so the team reaches it from a phone or tablet the same way as from a computer: open the address and sign in. There's no separate preview command.

Before a change is deployed, the project owner can try it on real devices with `npm run dev:local`, which uses a local file of sample data and the local stand-in for sign-in, never the shared data on Supabase:

- A documented option makes it reachable from a phone or tablet on the same Wi-Fi, and prints the address to open.
- Without that option, it and `npm run dev` stay as they are, reachable only from the computer they run on.

## Affected users and systems

- The sales team, who sign in on their phones, tablets and computers and get layouts that suit any window size as soon as it's deployed.
- The project owner, who tries the phone and tablet layouts on real devices, first with `npm run dev:local` over Wi-Fi, then on the deployed app.
- Accountable's screens, its documentation, its end-to-end tests, which add Safari's engine and touch screens, and an option on `npm run dev:local`. Its records, business rules, sign-in, Supabase and Render don't change, and no other systems are involved.

## Constraints

- The technology in `docs/TECH_STACK.md`, and Accountable's brand guidelines, which still take priority over any general design guidance.
- One app, with the same addresses for every device. There's no separate mobile site.
- No feature is removed from any layout. Something can move into a menu, but it can't disappear.
- No page scrolls sideways at any width from 320 px up. The pipeline board is the one exception, and only the board itself scrolls.
- On touch screens of any size, anything that can be tapped is at least 44 by 44 px, and tapping a field doesn't make the page zoom in.
- Users can zoom in, and text enlarged to 200% is still readable, with nothing cut off.
- Nothing is hidden behind a phone's notch, rounded corners or home bar.
- It works in the current and previous major versions of Safari on iPhone and iPad, Chrome on Android, and Chrome, Edge, Firefox and Safari on a computer. The end-to-end tests run in Chrome and in Playwright's WebKit, Safari's engine, with phone and tablet sizes and touch as well as the laptop. Firefox and Edge are checked by hand.
- It stays quick on a mid-range phone with the MVP's amounts of data: about 1,000 contacts, 500 deals and 5,000 activities.
- Existing data is kept, with nothing for the user to do when they update.
- Not in this version: an app from the App Store or Google Play; installing it on a phone's home screen; working offline on a phone; push notifications; smartwatches, TVs or screens narrower than 320 px.

## Success criteria

1. Every screen, form, menu and warning, the sign-in page included, is checked by eye in light and dark mode at each of these sizes, with nothing cut off, overlapping or too small to read, and no page scrolling sideways:

   | Screen | Size in px |
   |---|---|
   | Small phone | 320 × 568 |
   | Typical phone | 390 × 844 |
   | Phone on its side | 844 × 390 |
   | Tablet | 768 × 1024 |
   | Tablet on its side | 1024 × 768 |
   | Laptop | 1366 × 768 |
   | Desktop | 1920 × 1080 |
   | Large monitor | 2560 × 1440 |

2. Slowly resizing a window from 2560 px down to 320 px never shows a broken layout on any screen.
3. On a phone, using only touch, someone can add, find, sort, edit and delete organizations, contacts and deals, filter contacts by status, log, edit and delete an activity, and mark a follow-up done.
4. On a phone, a deal can be moved to another stage, and higher or lower in its own column, both by dragging and from its menu. It stays there after a refresh, and the totals change as soon as it moves. Scrolling up, down and sideways across the board doesn't move any card.
5. Someone new to Accountable, holding a phone with the sample data and no instructions, can find which companies we deal with, who our contacts are, what's in the pipeline, what happened last with a customer and what needs doing next, each within a few taps of the dashboard.
6. Turning the phone or resizing the window partway through a form loses nothing that was typed, and keeps the current search, filter and sorting.
7. Everything in the MVP's success criteria still passes on a laptop, and its screens look as good as they did before.
8. With its Wi-Fi option, `npm run dev:local` opens on a phone on the same Wi-Fi, and someone can sign in with the test account and see only sample data. The shared data on Supabase is untouched. Without the option, neither `npm run dev` nor `npm run dev:local` can be opened from another device.
9. On the deployed app, a team member can sign in on a phone and tablet, stay signed in across turning and resizing, and sign out from the menu.
10. Before it's called done, the coding agent has used every section and every action end to end in a real browser, at phone, tablet and laptop sizes, in light and dark mode, and with touch turned on for the first two, with no errors in the browser's console, fixing what it finds. Then the project owner tries it on a real iPhone, a real Android phone and a tablet, and has the final say, including on how it looks. Passing tests is necessary, but it isn't enough.

## Open questions

- Installing Accountable on a phone's home screen, working offline and follow-up reminders are for a later intent.
