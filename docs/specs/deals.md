# Deals and stage changes

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Stage changes

- **S1.** These rules apply however a stage changes: dragging on the board with a mouse, by touch or with the keyboard, from a card's menu, in the deal form, or anywhere else.

| Move | Probability | Close date | Main contact | Timeline |
|---|---|---|---|---|
| To an open stage | The new stage's usual one | Unchanged | Unchanged | New entry |
| To Won | 100% | Today | Status becomes Customer | New entry |
| To Lost | 0% | Today | Unchanged | New entry |
| From Won or Lost to an open stage | The new stage's usual one | Unchanged | Unchanged, stays a Customer if they were one | New entry |

- **S2.** The entry reads "Moved from Proposal to Negotiation". It appears on the deal's timeline, on its main contact's timeline, on its organization's timeline and in the dashboard's recent activity.
- **S3.** Moving a card within its own column changes nothing but its place, and adds no entry.
- **S4.** A probability set by hand stays until the stage changes.
- **S5.** A won deal with a blank main contact is still won. There's just no contact to update.
- **S6.** A contact's status can be edited by hand at any time. Nothing else changes it back.

## Backend rules

`rules.py` holds one function that applies a stage change, used by both the deal update and the move. It runs in one transaction, so a failure leaves nothing half done:

1. Add the `stage_changes` row.
2. Set the probability to the new stage's usual one, unless this request gave one.
3. On Won or Lost, set the close date to today, unless this request gave one.
4. On Won, set the main contact's status to customer, if there is a main contact, and record the signed-in person as the one who last changed the contact if that changed its status.
5. Put the deal at the top of the new column, unless this request gave a place.

The function takes today's date and the signed-in person, as `by`, as arguments, so tests can fix both, and so does `add_deal`. The deal records that person as the one who last changed it, following [U7](people.md#requirements). The sample data in `crm/sample_data.py` passes no one, which shows as "Sample data".

Adding a deal at Won uses step 4 and writes no `stage_changes` row. Moving a card renumbers the target column in the same transaction. With a few hundred rows at most, this is simple and quick enough, and no fractional position scheme is needed. Several people can move cards at once, and more than one backend can share the database (Render, and `npm run dev` on someone's computer), so the renumbering locks the column's rows in the database while it works rather than relying on a lock inside one backend.
