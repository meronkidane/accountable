# Activities and timelines

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Requirements

- **A1.** Every contact page and deal page has a Log activity button. An activity relates to one contact or one deal, never both.
- **A2.** Activities can be edited and deleted from any timeline they appear on.
- **A3.** A follow-up can be ticked done on a timeline or on the dashboard, and unticked on a timeline. Once done, it leaves the dashboard but stays on its timeline, marked done.
- **A4.** Timelines show the newest first. Each entry shows its type, when it happened, its description, any follow-up, and a link to the contact or deal it belongs to. An activity also shows who added it, following [U9](people.md#requirements).
- **A5.** Timelines show 50 entries at first, with a Show more button that reaches the end, however long the timeline is. If it fails, what's showing stays.
- **A6.** A timeline works the same in every layout. Each entry's Edit and Delete and its follow-up tick are always showing, never only on hover, and each has a 44px tap area on a touch screen. In the compact layout an entry spans the width, with Edit and Delete in a More menu at its top right. The activity form follows [F12 to F14](records.md#adding-and-editing), and logging one is always within reach, following [R8](records.md#record-pages).

| Timeline on | Shows |
|---|---|
| Deal | Its activities and stage changes |
| Contact | Their activities, plus the activities and stage changes of deals where they're the main contact |
| Organization | Everything from its contacts and its deals, each entry once |

## Timelines in the API

A timeline merges activities and stage changes in the backend, removes duplicates and sorts them newest first. Each entry says what it is, so the frontend can show the right controls: stage-change entries have no Edit or Delete. An activity entry carries the name of who added it, or none for sample data, along with who last changed it and both times, as [the API](data-and-api.md#api) says. A stage-change entry names nobody, because who moved a deal isn't recorded.
