# Sign-in and people

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

A small team shares one Accountable. Everyone signs in, everyone works on the same organizations, contacts, deals and activities, and each record shows who added it.

## Requirements

- **U1.** Signed out, every address shows the sign-in screen, the not-found page included. After signing in, the app opens the address that was asked for.
- **U2.** People sign in with an email and a password, through Supabase Auth. There's no sign-up page, no password reset and no other way to sign in. People are added in Supabase's dashboard, and the sign-in screen says to ask whoever runs Accountable for an account.
- **U3.** A wrong email or password says "That email and password don't match." If Supabase can't be reached, the screen says so and keeps what was typed. The Sign in button sends once, however quickly it's pressed.
- **U4.** Signing in lasts across reloads and restarts in this browser, until the person signs out or the sign-in can't be renewed, for example because they were removed in Supabase. The backend accepts a sign-in token until it runs out, which is up to an hour on Supabase, so someone removed can keep working until then. After that, the next thing they do shows the sign-in screen, and signing in again returns to the same address.
- **U5.** Every API route refuses a request without a valid sign-in, with a 401 and "Sign in to continue." The backend checks the sign-in on every request and takes the person from it, never from anything else in the request.
- **U6.** Signing out, from the [menu](shell.md#requirements), shows the sign-in screen and forgets everything the app had read, so the next person on the computer, phone or tablet sees none of it.
- **U7.** Each organization, contact, deal and activity records who added it and who last changed it. A change is any save that alters the record, including what follows from it: moving a deal changes the deal, and a win that makes its main contact a customer changes the contact too. Ticking a follow-up done changes the activity. A link blanked by a delete changes nothing, so it doesn't count.
- **U8.** A person is shown by their display name from Supabase, or their email if they have no display name. Records from the sample data show "Sample data". Someone removed from Supabase keeps their name on what they added and changed. A display name changed in Supabase reaches the sign-in token only when the sign-in is next renewed, within the hour, or the person signs in again, and then shows everywhere.
- **U9.** Each record page shows who added the record and when, and who last changed it and when if it has changed since. Each activity on a timeline shows who added it. Stage-change entries name nobody, because who moved a deal isn't recorded.
- **U10.** Everyone can do everything. There are no roles or permissions.
- **U11.** When two people change the same record, the last save wins. Changes made by others show when the window is used again or the page is reloaded.
- **U12.** The sign-in screen works in every layout, by touch and by keyboard. The Email box brings up the email keyboard, with no automatic capital or correction, and the browser or the phone can fill in a saved email and password. A sign-in lasts across turning the device and resizing the window, as U4 says, and Sign out is in the menu in every layout.

## Screen

The sign-in screen has no top bar. One panel sits in the middle of the page background, 400px wide, or the window's width less 16px either side when that's narrower, holding the Accountable wordmark, the Email and Password boxes, a Primary Sign in button across the panel's width, and a line of muted text under it: "No account? Ask whoever runs Accountable to add you." Errors show under the button. The screen follows the theme remembered in this browser, as every page does. On a phone with the keyboard up, the panel moves up so the box being typed in and the Sign in button both stay in view, and on a short window the page scrolls rather than cutting the panel off.

On a record page, the details panel ends with two quiet lines in muted ink:

```
Added         Dana Reyes, Oct 31, 2026
Last changed  Sam Carter, Nov 2, 2026
```

The second line is left out when the record hasn't changed since it was added. A sample record shows "Sample data" in place of a name. These lines are `AddedAndChanged` in `crm/RecordLayout.tsx`, which `crm/pages/Organization.tsx`, `Contact.tsx` and `Deal.tsx` each put at the end of their details. An activity on a timeline shows "Added by Dana Reyes" in muted ink under its description, or just "Sample data" for a sample activity.

## Frontend

- **Sign-in:** the browser holds only Supabase's publishable key, never a secret. It signs in with Supabase Auth through `@supabase/auth-js`, in `lib/auth.ts`, and sends the sign-in token with every API request. The app shows nothing until the stored sign-in has been read, so someone signed in never sees the sign-in screen flash, and it never changes the address, so the address asked for is still there after signing in. A 401 from the API ends the session, which shows the sign-in screen and keeps the address. A wrong email or password, which Supabase answers with a 400, gets the mismatch message, and anything else, including no answer, gets "Can't reach the sign-in service. Check your internet connection."
- **Where the sign-in is kept:** in local storage under `accountable-auth`. If the browser refuses storage, it's kept in memory instead, so the person can still sign in, but only for that tab until it's reloaded.
- **Signing out:** from the menu, and after a 401, signs out of this browser only (`scope: "local"`). Supabase is asked to end the sign-in when it can be reached, and the sign-in is forgotten here either way, so signing out works offline. TanStack Query's cache is cleared whenever the session ends, whether by signing out or by a renewal Supabase refused.
- **The sign-in form:** Email is `type="email"` with `autocomplete="username"`, `autocapitalize="off"` and `spellcheck="false"`, and Password is `type="password"` with `autocomplete="current-password"`, inside a real `<form>`, so password managers on computers and phones recognize it and offer to fill it in and save it.
- **Initials:** taken from the name that's shown: the first letters of its first and last words, or one letter for a single word or an email, in capitals.

## Backend rules

- **Checking the sign-in:** `auth.check` in `auth.py` runs as middleware in `main.py` on every `/api` address, an unknown one included, before the JSON-only check and before routing, so a route can't be added without it, and a signed-out request gets a 401 and never a 415, 404 or 422. It takes the token from `Authorization: Bearer` and verifies its ES256 signature against the keys at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, which PyJWT's `PyJWKClient` fetches and keeps. It refuses a token that has expired, whose `aud` or `role` isn't `authenticated`, or whose `is_anonymous` is true. Routes that write take the person through the `current_user` dependency, which reads what the middleware kept.
- **The signing keys:** fetched when the backend starts, so the first request doesn't wait for them. If Supabase publishes none, as a project still on the old shared secret does, the start stops and says to turn on the asymmetric signing keys. If Supabase can't be reached at the start, it only logs a warning. If the keys can't be fetched during a request, the reply is a 500 "Something went wrong.", not a 401, so the browser doesn't sign the person out over a network problem.
- **People:** the token carries the person's Supabase id (`sub`), `email` and display name, from `user_metadata`'s `display_name`, then `full_name`, then `name`, because Supabase's dashboard has stored it under each of these at different times. The frontend works out the shown name the same way. The check saves these to the `users` table whenever they're new or have changed, keeping a copy in the process so most requests write nothing, so a record's added-by and changed-by point at a row that holds the name to show, and a changed name shows everywhere once the token carries it, as U8 says.
- **Who did it:** every write sets `updated_by`, and every insert also sets `created_by`, from the signed-in person. The sample data leaves both blank, which is what shows as "Sample data".
