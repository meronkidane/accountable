# App shell

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Requirements

- **N1.** Signed in, a top bar on every screen links to the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. It also holds the search box, today's date and the menu. The app opens on the Dashboard. Signed out, every screen is the [sign-in screen](people.md#screen).
- **N2.** Every section and record has its own address, so refresh, back and forward all work.
- **N3.** The app is designed for 1280px wide and up, in light mode and dark mode. There's no phone layout.
- **N4.** Opening a record that no longer exists shows "This deal no longer exists" (or the matching word) with a link back to its section. So does an address that couldn't be a record, such as `/deals/abc`. An unknown address shows "This page no longer exists" with a link to the Dashboard, and keeps the top bar.
- **N5.** If the backend can't be reached, the app says so and says to check the internet connection. It never shows a blank screen.
- **N6.** If a screen's data can't be read for any other reason, the screen says so and offers Try again. What's already showing stays, and a failed read never shows figures or an empty list as if they were real.
- **N7.** A round button showing the person's initials, at the right end of the top bar beside today's date, opens the menu. It's on every page, the not-found page included. The menu shows the person's name and email, or the email once for someone with no display name, a Theme choice of Light, Dark and System with the current one marked, and Sign out. It works by keyboard, and Escape or a click elsewhere closes it. The button's label for screen readers is "Account menu".
- **N8.** System is the default, and follows the device's light or dark setting, including when the device changes it while the page is open. Light and Dark stay put whatever the device says. Every section, chart, dialog and message follows the theme, and so does the sign-in screen. The choice is remembered in this browser across reloads, restarts and signing out, and applied before the page first shows, so a dark page never flashes light while loading. If the browser won't store it, the choice still works until the page is reloaded, and the app opens on System.
- **N9.** The search box in the top bar finds organizations, contacts and deals by any part of their name, ignoring case. It searches as you type, from the first character.
- **N10.** Results drop down under the box in three groups, Organizations, Contacts and Deals, each sorted by name and showing up to 5. A group with no matches is left out, and no matches at all says "No matches for" and the text typed. A deal shows its organization beside its name and a contact shows theirs, so two records with the same name can be told apart.
- **N11.** Choosing a result opens its record, closes the results and clears the box. The arrow keys move through the results, Enter opens the highlighted one, and Escape closes them. If the search fails, the results say so, and typing again tries again.
- **N12.** The search boxes on the tables stay as they are, described in [T2](records.md#tables).

## Screen

A rounded bar in the panel color across the top holds the Accountable wordmark, set in Instrument Sans, then the five sections with icons and labels, then the search box, then today's date and the initials button at the far right. The current section is a Sea Green pill with Midnight text. The bar floats on the page background with space around it, so there's no line across the top of the page. There's no logo yet: `assets/accountable.jpg` is the course illustration.

The search box is 240px wide, in the page color with no outline, with a search icon and "Search" as its placeholder. Its results open in a panel under it, 360px wide, with the record picker's shadow, a small muted heading for each group and the matching part of each name in bold.

The initials button is 32px round, in the page color with ink text in Instrument Sans at 13px and weight 600. The menu opens under it as a panel with the same shadow: the name and email in muted ink at the top, the email left out when it's the name shown, then Theme with its three choices as a row of small buttons, the current one a Sea Green pill with Midnight text, then Sign out.

Turning the device or resizing the window keeps the same record, search, filter and sorting, and anything half-typed in a form.

## Frontend

- **Search:** `crm/Search.tsx`, which `App.tsx` passes to `components/Shell.tsx` as its `search` slot. It asks `GET /api/search` once typing pauses for 150ms, and drops a reply that arrives after a newer one was asked for, because the text is the query's key. Spaces at either end are ignored, so spaces alone search for nothing. Built with `cmdk` and Radix Popover, as the record pickers are.
- **The menu:** `components/AccountMenu.tsx`, which `Shell` renders itself, built with Radix's dropdown menu. Choosing a theme leaves the menu open, so the page can be seen changing under it.
- **The theme:** `lib/theme.ts` reads, applies and remembers it under the `accountable-mode` key, and anything stored but `light` or `dark` reads as System. The inline script in `index.html` applies it before the first paint, and `main.tsx` calls `startTheme()` before the app mounts, so System follows the device from the moment the page loads, the sign-in screen included. If the browser refuses storage, the choice is kept in memory until the page is reloaded, and then it's System.
