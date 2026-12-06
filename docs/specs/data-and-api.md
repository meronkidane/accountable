# Data model and API

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Data model

The data lives in Postgres on Supabase, and the tests and local copies use SQLite, through the same tables and queries. Every table but `users` also has `id` and `created_at`, and all but `stage_changes` and `users` have `updated_at`. Organizations, contacts, deals and activities also have:

| Column | Type | Notes |
|---|---|---|
| created_by | foreign key to `users` | who added it, blank for sample data |
| updated_by | foreign key to `users` | who last changed it, blank for sample data |

**users**

One row for each person who has used Accountable, kept up to date from their sign-in. It's how a record shows a name.

| Column | Type | Notes |
|---|---|---|
| id | text | the person's Supabase id, the primary key |
| email | text | required |
| display_name | text | optional, from Supabase |

Nobody is ever deleted from this table, so a record keeps the name of whoever added it.

**organizations**

| Column | Type | Notes |
|---|---|---|
| name | text | required |
| website, industry, notes | text | optional |

**contacts**

| Column | Type | Notes |
|---|---|---|
| name | text | required |
| email, phone, job_title | text | optional |
| organization_id | foreign key | set to blank when the organization is deleted |
| status | text | `lead`, `qualified` or `customer` |

**deals**

| Column | Type | Notes |
|---|---|---|
| name | text | required |
| organization_id | foreign key | set to blank when the organization is deleted |
| main_contact_id | foreign key | set to blank when the contact is deleted |
| stage | text | one of the six stages |
| value | integer | whole US dollars, 0 or more |
| probability | integer | 0 to 100 |
| close_date | date | expected if open, actual if closed |
| position | integer | place in its column, lowest at the top |

**activities**

| Column | Type | Notes |
|---|---|---|
| type | text | `note`, `call` or `email` |
| contact_id | foreign key | deleted with the contact |
| deal_id | foreign key | deleted with the deal |
| description | text | required |
| occurred_at | datetime | stored in UTC |
| follow_up_date | date | optional |
| follow_up_done | boolean | false by default |

A check constraint makes sure exactly one of `contact_id` and `deal_id` is set.

**stage_changes**

| Column | Type | Notes |
|---|---|---|
| deal_id | foreign key | deleted with the deal |
| from_stage, to_stage | text | |
| changed_at | datetime | stored in UTC |

Stage changes get their own table because they aren't activities: they have no type or description, can't be edited, and give the funnel its history.

Notes for the build:

- **Links:** required links are enforced by the API, not the database, because deletes have to be able to blank them. The database columns allow blank.
- **Two databases:** SQLite-specific and Postgres-specific code stays in `db.py`. Every query is written once, with SQLAlchemy Core, and behaves the same on both. The tests run only on SQLite, so anything that could differ is kept out of the queries: search compares lowercased name and text, and a timeline's merge and sort are the same SQL on both.
- **Whole numbers:** ids, values, positions and the foreign keys to them are 64-bit in both databases, through `BigId` in `db.py`. Postgres's ordinary integer stops at about 2.1 billion, below the largest deal value and id the API accepts. On SQLite `BigId` stays `INTEGER`, which is already 64-bit there, because only an `INTEGER` primary key can use `AUTOINCREMENT`, so migration `0001` renders the same SQL on SQLite as it always has.
- **New database:** a first start builds and fills the database so that an interrupted first start can't leave an empty database behind, as [Backend rules](running.md#backend-rules) describes for each database.
- **Ids:** never used twice, so an old address can't open a different record. SQLite would otherwise give the newest record's id to the next one after a delete. Every table with a numbered id, which is all but `users`, gets `TABLE_OPTIONS` from `db.py`. Postgres never reuses an id.
- **Foreign keys:** Postgres always enforces them. SQLite turns these off by default. Turn them on for each connection with `connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)` in a SQLAlchemy connect event. This keeps to the "no raw SQL" rule, and it has been checked on Python 3.12.
- **Migrations:** these run all in one transaction on both databases. On SQLite they run with foreign keys off, because SQLite makes most table changes by rebuilding the table, and dropping the old table with foreign keys on would run its delete rules, blanking links and deleting activities. Every migration runs on both databases, apart from `0002`, which rebuilds every table so SQLite never reuses an id, and does nothing on Postgres, where rebuilding a table others link to would fail and ids are never reused anyway. A migration turns row level security on for any table it adds, through `db.enable_row_level_security`, which does nothing on SQLite. `0003` turns it on for every table, `alembic_version` included, as [Security](quality.md#security) says.
- **Case:** SQLite's own `lower` folds only A to Z, so `db.py` replaces it on each SQLite connection with Python's, which folds accented capitals as Postgres does.
- **Writers:** writes go one at a time within a backend. On Postgres, each write also takes a transaction-level advisory lock, because the deployed app and someone's `npm run dev` can write to the same database, and the first start's build and fill takes it too. Connections to Postgres are checked before use, because Supabase's pooler drops idle ones.
- **Times:** `created_at`, `updated_at`, `occurred_at` and `changed_at` are stored in UTC with no time zone attached, the same on both databases.
- **Indexes:** on every foreign key, `created_by` and `updated_by` included, `deals (stage, position)`, `activities (occurred_at)`, `activities (follow_up_date)` and `stage_changes (changed_at)`.
- **Dates:** close dates and follow-up dates are plain dates. In the frontend, always read them with date-fns `parseISO`. `new Date("2026-10-31")` reads as UTC and shows the day before in US time zones.
- **Probabilities:** the six usual probabilities live in one place in the backend. The frontend reads them from `GET /api/meta`.

## API

All routes are under `/api` and use JSON. Every route needs a valid sign-in, sent as `Authorization: Bearer` and the token, and returns 401 and "Sign in to continue." without one, before anything else is checked, as [the backend rules for signing in](people.md#backend-rules) describe. An `/api` address no route answers is a 404, whatever the method, and never gets the app's page. Validation errors return 422 with a message per field, and a missing record returns 404. An id that couldn't be a record, such as one too large for SQLite, is a validation error, and so is text with no valid encoding.

| Method and path | Purpose |
|---|---|
| `GET /meta` | Stages in order with usual probabilities, statuses, activity types |
| `GET /organizations` | All rows, with contact count, open deal count, open value, last activity |
| `POST /organizations` | Add |
| `GET /organizations/{id}` | One record with its contacts and deals |
| `PATCH /organizations/{id}` | Edit the fields sent |
| `DELETE /organizations/{id}` | Delete |
| `GET /organizations/{id}/delete-impact` | The counts for the delete dialog |
| `GET /organizations/{id}/timeline?limit&offset` | Timeline |
| `/contacts`, `/contacts/{id}` and so on | The same set of routes |
| `/deals`, `/deals/{id}` and so on | The same set of routes |
| `POST /deals/{id}/move` | Body: `stage`, `before_deal_id` (null for the end of the column). Returns the deal and what else changed. |
| `POST /activities` | Add, with `contact_id` or `deal_id` |
| `PATCH /activities/{id}` | Edit, including marking a follow-up done |
| `DELETE /activities/{id}` | Delete |
| `GET /dashboard` | Everything on the dashboard, in one reply |
| `GET /search?q` | Up to 5 organizations, 5 contacts and 5 deals whose names contain `q`, ignoring case, with `%` and `_` taken literally, each group sorted by name. `q` is 1 to 100 characters. Replies `{ organizations: [{id, name}], contacts: [{id, name, organization_name}], deals: [{id, name, organization_name}] }`, with a null `organization_name` for a blank link. Its route and reply models are in `crm/routers/search.py`. |

Each organization, contact, deal and activity in a reply, a timeline's activity entries included, carries `created_at`, `created_by_name`, `updated_at` and `updated_by_name`: when it was added and last changed, and the name to show for each, or null for sample data, so the frontend never looks people up. The names come from joining `users` twice, through `with_names` in `auth.py`. A timeline's stage-change entries carry the same four fields, with both names null and the change's `created_at` as both times. When FastAPI serves the built frontend, any address outside `/api` that isn't a built file gets the app's page, so the frontend's own addresses work after a refresh. These need no sign-in, because the sign-in screen is part of them.

The list routes return every row, and the table does its searching, sorting and paging in the browser. At these limits that's small and quick, and it makes typing in the search box feel instant.
