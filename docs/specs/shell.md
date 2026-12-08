# App shell

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Requirements

- **N1.** Signed in, every screen links to the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. Every screen also has the search box, today's date and the menu, placed for each layout as N13 says. The app opens on the Dashboard. Signed out, every screen is the [sign-in screen](people.md#screen).
- **N2.** Every section and record has its own address, so refresh, back and forward all work. The addresses are the same on every device, and there's no separate mobile site.
- **N3.** The app works at every window width from 320px up, in light mode and dark mode. The width of the window picks the layout, never the kind of device: [compact](../spec.md#terms) from 320 to 767px, [medium](../spec.md#terms) from 768 to 1023px and [wide](../spec.md#terms) from 1024px. Every width works, not only the typical ones. No page scrolls sideways at any width from 320px up: only the pipeline board itself may, following [P12 and P13](pipeline.md#requirements). On a very large monitor the page stops growing at 1600px wide and sits in the middle, so lines and tables stay easy to read. No feature is missing from any layout: a control can move into a menu, but it can't disappear.
- **N4.** Opening a record that no longer exists shows "This deal no longer exists" (or the matching word) with a link back to its section. So does an address that couldn't be a record, such as `/deals/abc`. An unknown address shows "This page no longer exists" with a link to the Dashboard, and keeps the navigation.
- **N5.** If the backend can't be reached, the app says so and says to check the internet connection. It never shows a blank screen.
- **N6.** If a screen's data can't be read for any other reason, the screen says so and offers Try again. What's already showing stays, and a failed read never shows figures or an empty list as if they were real.
- **N7.** A round button showing the person's initials, at the right end of the top bar, opens the menu. It's on every page, the not-found page included, in every layout. The menu shows the person's name and email, or the email once for someone with no display name, a Theme choice of Light, Dark and System with the current one marked, and Sign out. In the compact and medium layouts, whose top bar has no room for it, it shows today's date too, at its top. It works by keyboard, and Escape, a click or a tap elsewhere closes it. The button's label for screen readers is "Account menu".
- **N8.** System is the default, and follows the device's light or dark setting, including when the device changes it while the page is open. Light and Dark stay put whatever the device says. Every section, chart, dialog and message follows the theme, in every layout, and so does the sign-in screen. The choice is remembered in this browser across reloads, restarts and signing out, and applied before the page first shows, so a dark page never flashes light while loading. If the browser won't store it, the choice still works until the page is reloaded, and the app opens on System.
- **N9.** The search box in the top bar finds organizations, contacts and deals by any part of their name, ignoring case. It searches as you type, from the first character.
- **N10.** Results drop down under the box in three groups, Organizations, Contacts and Deals, each sorted by name and showing up to 5. A group with no matches is left out, and no matches at all says "No matches for" and the text typed. A deal shows its organization beside its name and a contact shows theirs, so two records with the same name can be told apart.
- **N11.** Choosing a result opens its record, closes the results and clears the box. The arrow keys move through the results, Enter opens the highlighted one, and Escape closes them. If the search fails, the results say so, and typing again tries again.
- **N12.** The search boxes on the tables stay as they are, described in [T2](records.md#tables).
- **N13.** The navigation suits each layout:

| Layout | The five sections | Search | Today's date | Menu |
|---|---|---|---|---|
| Compact | A bar at the bottom of the screen, within reach of a thumb, each section an icon over its name | A search button in the top bar, which opens search over the whole screen | In the menu | The initials button in the top bar |
| Medium | In the top bar, as icons, with the current section's name beside its icon and every icon named for screen readers | The search box in the top bar, narrower | In the menu | The initials button in the top bar |
| Wide | In the top bar, with icons and names, as before | The search box in the top bar | In the top bar | The initials button in the top bar |

  In the compact layout, search opens with the box at the top and the keyboard up, the results fill the screen under it, and a Close button, Escape or the device's back gesture closes it. N9 to N11 hold in every layout.
- **N14.** Everything works by touch and by mouse, in every layout, and nothing depends on hovering: whatever shows on hover, such as a chart's figures, also shows on a tap, and a name cut off with an ellipsis is shown in full on the record a tap opens. On a touch screen of any size, anything that can be tapped is at least 44 by 44px, and tapping a field never makes the page zoom in. People can still zoom in with two fingers, and text enlarged to 200% stays readable with nothing cut off. Nothing sits behind a phone's notch, rounded corners or home bar.
- **N15.** Turning the device or resizing the window keeps the same record, search, filter and sorting, and anything half-typed in a form. An open form or delete dialog stays open across the change. The top bar's search results and the menu may close, but what was typed in the search box stays.

## Screen

### Wide

A rounded bar in the panel color across the top holds the Accountable wordmark, set in Instrument Sans, then the five sections with icons and labels, then the search box, then today's date and the initials button at the far right. The current section is a Sea Green pill with Midnight text. The bar floats on the page background with space around it, so there's no line across the top of the page. There's no logo yet: `assets/accountable.jpg` is the course illustration.

The search box is 240px wide, in the page color with no outline, with a search icon and "Search" as its placeholder. Its results open in a panel under it, 360px wide, with the record picker's shadow, a small muted heading for each group and the matching part of each name in bold.

The initials button is 32px round, in the page color with ink text in Instrument Sans at 13px and weight 600. On a touch screen its tap area is 44px, with the circle drawn at 32px inside it. The menu opens under it as a panel with the same shadow: the name and email in muted ink at the top, the email left out when it's the name shown, then Theme with its three choices as a row of small buttons, the current one a Sea Green pill with Midnight text, then Sign out.

From 1024 to 1279px, where the five names, the search box and the date can't all fit, the sections show as icons with only the current one named, as in the medium layout, and the search box is 200px. From 1280px every section has its name and the box is 240px.

### Medium

The same floating top bar, with the wordmark, the five sections as icon buttons, the current one a Sea Green pill holding its icon and name, then the search box at 200px and the initials button. Today's date moves to the top of the menu, because at 768px it would be cut off. The search results panel opens under the box at 360px, kept inside the window, and the menu is 240px wide.

### Compact

```
+----------------------------------+
| Accountable           (Q)   (DR) |   top bar: wordmark, search button, initials
+----------------------------------+

  page content, one column

+----------------------------------+
| [Dash]  Orgs  Contacts Deals Pipe|   bottom bar: icon over name, current is a Sea Green pill
+----------------------------------+
   home bar space
```

The top bar holds the wordmark, a search button and the initials button. The five sections sit in a bottom bar, a rounded panel that floats 8px above the bottom of the screen and 8px in from each side, plus whatever the device reserves for its home bar and rounded corners. Each section is an icon over its name, in Instrument Sans at 11/14 and weight 600, sharing the bar's width equally, and the current one is a Sea Green pill with Midnight text. Under 360px wide, where "Organizations" can't fit its share, it reads "Orgs", the only shortened name in the app, with "Organizations" as its name for screen readers. The page leaves room at its foot so the bar never covers the last row of anything.

Search opens as a full-screen panel in the panel color: the box at the top with Close beside it, then the three groups of results. The menu opens under the initials button, as wide as the window less 16px either side, with today's date at its top.

## Frontend

- **Search:** `crm/Search.tsx`, which `App.tsx` passes to `components/Shell.tsx` as its `search` slot. It asks `GET /api/search` once typing pauses for 150ms, and drops a reply that arrives after a newer one was asked for, because the text is the query's key. Spaces at either end are ignored, so spaces alone search for nothing. Built with `cmdk` and Radix Popover, as the record pickers are. In the compact layout the same component, changed by CSS alone, shows its box and results in a full-screen panel, so turning the device keeps what's typed. Opening the panel adds an entry to the page's history, with `{ searchPanel: true }` as its state, so the back gesture closes it, and choosing a result replaces that entry, so back from the record returns to the page. The entry counts only in the compact layout: on a window widened with the panel open, Escape and choosing a result act as they do for the box, and narrowing the window again shows the panel as it was.
- **The menu:** `components/AccountMenu.tsx`, which `Shell` renders itself, built with Radix's dropdown menu. Choosing a theme leaves the menu open, so the page can be seen changing under it.
- **The theme:** `lib/theme.ts` reads, applies and remembers it under the `accountable-mode` key, and anything stored but `light` or `dark` reads as System. The inline script in `index.html` applies it before the first paint, and `main.tsx` calls `startTheme()` before the app mounts, so System follows the device from the moment the page loads, the sign-in screen included. If the browser refuses storage, the choice is kept in memory until the page is reloaded, and then it's System.
- **The navigation:** `components/Shell.tsx` draws the top bar and, in the compact layout, the bottom bar, from one list of sections, so the two can't disagree. Which bar shows is CSS alone, following [the layout rules](architecture.md#frontend), so turning the device re-mounts nothing.
- **The viewport:** `index.html` sets `width=device-width, initial-scale=1, viewport-fit=cover`, and never `maximum-scale` or `user-scalable=no`, so people can zoom. The bars pad themselves with `env(safe-area-inset-*)`, and full-screen panels use `100dvh`, so a phone's own toolbars don't hide their foot.
