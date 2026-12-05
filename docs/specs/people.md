# Sign-in and people

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

A small team shares one Accountable. Everyone signs in, everyone works on the same organizations, contacts, deals and activities, and each record shows who added it.

## Requirements

- **U1.** Signed out, every address shows the sign-in screen, the not-found page included. After signing in, the app opens the address that was asked for.
- **U2.** People sign in with an email and a password, through Supabase Auth. There's no sign-up page, no password reset and no other way to sign in. People are added in Supabase's dashboard, and the sign-in screen says to ask whoever runs Accountable for an account.
- **U3.** A wrong email or password says "That email and password don't match." If Supabase can't be reached, the screen says so and keeps what was typed. The Sign in button sends once, however quickly it's pressed.
- **U4.** Signing in lasts across reloads and restarts in this browser, until the person signs out or the sign-in can't be renewed, for example because they were removed in Supabase. Then the next thing they do shows the sign-in screen, and signing in again returns to the same address.
- **U5.** Every API route refuses a request without a valid sign-in, with a 401 and "Sign in to continue." The backend checks the sign-in on every request and takes the person from it, never from anything else in the request.
- **U6.** Signing out, from the [menu](shell.md#requirements), shows the sign-in screen and forgets everything the app had read, so the next person at the computer sees none of it.
- **U7.** Each organization, contact, deal and activity records who added it and who last changed it. A change is any save that alters the record, including what follows from it: moving a deal changes the deal, and a win that makes its main contact a customer changes the contact too. Ticking a follow-up done changes the activity. A link blanked by a delete changes nothing, so it doesn't count.
- **U8.** A person is shown by their display name from Supabase, or their email if they have no display name. Records from the sample data show "Sample data". Someone removed from Supabase keeps their name on what they added and changed.
- **U9.** Each record page shows who added the record and when, and who last changed it and when if it has changed since. Each activity on a timeline shows who added it. Stage-change entries name nobody, because who moved a deal isn't recorded.
- **U10.** Everyone can do everything. There are no roles or permissions.
- **U11.** When two people change the same record, the last save wins. Changes made by others show when the window is used again or the page is reloaded.

## Screen

The sign-in screen has no top bar. One panel sits in the middle of the page background, 400px wide, holding the Accountable wordmark, the Email and Password boxes, a Primary Sign in button across the panel's width, and a line of muted text under it: "No account? Ask whoever runs Accountable to add you." Errors show under the button. The screen follows the theme remembered in this browser, as every page does.

On a record page, the details panel ends with two quiet lines in muted ink:

```
Added         Dana Reyes, Oct 31, 2026
Last changed  Sam Carter, Nov 2, 2026
```

The second line is left out when the record hasn't changed since it was added. An activity on a timeline shows "Added by Dana Reyes" in muted ink under its description.

## Frontend

- **Sign-in:** the browser holds only Supabase's publishable key, never a secret. It signs in with Supabase Auth and sends the sign-in token with every API request. A 401 from the API shows the sign-in screen and keeps the address.
- **Signing out:** clears TanStack Query's cache along with the sign-in.
- **Initials:** taken from the name that's shown: the first letters of its first and last words, or one letter for a single word or an email, in capitals.

## Backend rules

- **Checking the sign-in:** every `/api` route depends on one check, so a route can't be added without it. The check verifies the token's signature against Supabase Auth's keys at `SUPABASE_URL`, and refuses a token that has expired or isn't for a signed-in user. It runs before validation, so a signed-out request gets a 401 and never a 422.
- **People:** the token carries the person's Supabase id, email and display name. The check saves these to the `users` table whenever they're new or have changed, so a record's added-by and changed-by point at a row that holds the name to show, and a name changed in Supabase shows everywhere after that person's next request.
- **Who did it:** every write sets `updated_by`, and every insert also sets `created_by`, from the signed-in person. The sample data leaves both blank, which is what shows as "Sample data".
