# App shell

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Requirements

- **N1.** A top bar on every screen links to the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. The app opens on the Dashboard.
- **N2.** Every section and record has its own address, so refresh, back and forward all work.
- **N3.** The app is designed for 1280px wide and up, in light mode and dark mode. There's no phone layout.
- **N4.** Opening a record that no longer exists shows "This deal no longer exists" (or the matching word) with a link back to its section. So does an address that couldn't be a record, such as `/deals/abc`. An unknown address shows "This page no longer exists" with a link to the Dashboard, and keeps the top bar.
- **N5.** If the backend can't be reached, the app says so and says to check that Accountable is still running. It never shows a blank screen.
- **N6.** If a screen's data can't be read for any other reason, the screen says so and offers Try again. What's already showing stays, and a failed read never shows figures or an empty list as if they were real.
- **N7.** A sun and moon button at the right end of the top bar, beside today's date, switches between light mode and dark mode. It's on every page, the not-found page included, and every section, chart, dialog and message follows the mode. Its label for screen readers names what it does, such as "Switch to dark mode".
- **N8.** Light mode is the default. The choice is remembered in this browser across reloads and restarts, and applied before the page first shows, so a dark page never flashes light while loading. If the browser won't store it, the toggle still works until the page is reloaded, and the app opens in light mode.

## Screen

A rounded bar in the panel color across the top holds the Accountable wordmark, set in Instrument Sans, then the five sections with icons and labels, then today's date and the light and dark mode toggle at the far right. The toggle is a small icon button: a moon in light mode and a sun in dark mode. The current section is a Sea Green pill with Midnight text. The bar floats on the page background with space around it, so there's no line across the top of the page. There's no logo yet: `assets/accountable.jpg` is the course illustration.
