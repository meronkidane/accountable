# Pipeline

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Requirements

- **P1.** One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost. Each column is headed by a solid block in its stage color.
- **P2.** Dragging a card to another column changes its stage, following S1. Dragging within a column changes its place. A card can be dropped anywhere and stays there after a refresh and a restart. This holds with a mouse and by touch, following P11.
- **P3.** The board shows the total value and expected revenue of open deals. Each open column shows its deal count, total value and expected revenue. Won and Lost show their count and total value, because expected revenue means nothing for a closed deal.
- **P4.** All figures change the moment a card lands, before the server replies. If the save fails, the card returns to where it was and a message says so. Every move gets its own message, even if another move has started or the board has been left.
- **P5.** A card shows the deal's name, organization, main contact, value, probability and close date, in every layout. Clicking or tapping it opens the deal.
- **P6.** A late card stands out through a Late chip and a pale Raspberry tint across the whole card.
- **P7.** Each column has an Add deal button that opens the form at that stage.
- **P8.** After a drop on Won or Lost, a message says what else changed, such as "Marked as Won. Close date set to today. Sam Carter is now a customer."
- **P9.** Cards can also be moved with the keyboard, by dragging with the keyboard or from the card's menu.
- **P10.** Each card has a menu, in every layout, to move it without dragging: Move to and each of the other five stages, which puts it at the top of that column, and Move up and Move down, which swap it with the card above or below in its own column. Move up is left out for the top card and Move down for the bottom one. The menu opens from a button on the card, by mouse, touch or keyboard. A move from the menu follows S1 and P3, P4 and P8 exactly as a drop does.
- **P11.** By touch, a card is picked up by pressing and holding it, then dragged anywhere in its column, or to the edge of the screen to bring another stage into view and drop it there. It lands where it's dropped, as with a mouse. A quick swipe or scroll across the board, up, down or sideways, never picks up or moves a card, and neither does a tap.
- **P12.** In the compact layout the board shows one stage at a time, with the edge of the next stage in view. A swipe sideways moves to the next or previous stage and settles on it. A strip of the six stage names above the board shows which stage is in view, and tapping a name goes to that stage. The board's totals and the current stage's header, with its count, totals and Add deal, stay in view while its cards scroll.
- **P13.** In the medium layout several columns show at once, each at least 240px wide, and the board scrolls sideways. In the wide layout the six columns share the width down to 200px each, and below that the board scrolls sideways too. In every layout the board's totals and the column headers stay in view, and only the board scrolls sideways, never the page.

## Screen

```
Pipeline                      Open pipeline $1,240,000   Expected revenue $369,500

+-----------+ +-----------+ +-----------+ +-----------+ +-----------+ +-----------+
| New    11 | | Qualified | | Proposal  | | Negotiat. | | Won    32 | | Lost   12 |
| $310,000  | | $420,000  | | $290,000  | | $220,000  | | $494,500  | | $186,000  |
| Expected  | | Expected  | | Expected  | | Expected  | |           | |           |
| + Add deal| | + Add deal| | + Add deal| | + Add deal| | + Add deal| | + Add deal|
+-----------+ +-----------+ +-----------+ +-----------+ +-----------+ +-----------+
+-----------+ +-----------+
| $36,000   | | $36,000 Late   (late card: pale Raspberry tint)
| Deal name | | Deal name |
| Org       | | Org       |
| Contact   | | Contact   |
| 5%   Date | | 20%  Date |
+-----------+ +-----------+
```

Each column is headed by a solid block in its stage color, using the text color from the stage table. The block holds the stage name and deal count, the total value, the expected revenue for open stages, and Add deal. It stays put while the cards below it scroll, and the page header stays put too.

Cards are in the panel color on the page background and lead with their value, so the money is the first thing read down a column. A dragged card lifts with a soft shadow, the only shadow besides dialogs. Card text is cut off with an ellipsis if it doesn't fit, with the full text in the browser's own tooltip, because a component on each of 500 cards would slow dragging. By touch, where there's no hover, tapping the card opens the deal with the full text.

The card's menu button sits at its top right, beside the value, as a small icon in muted ink with "Move deal" as its name for screen readers. On a touch screen its tap area is 44px. The menu opens beside the card with the record picker's shadow, holding "Move to" over the other five stages, each with its stage color as a small swatch beside its name, then Move up and Move down.

A card picked up by touch lifts with the same shadow as one dragged by mouse, and its text can't be selected while it's held, so the phone shows no copy menu.

### Compact

```
Pipeline
Open pipeline $1,240,000   Expected $369,500

 [New]  Qualified  Proposal  Negotiation  Won  Lost      stage strip, the current one a pill in its color

+----------------------------+ +--
| New                     11 | |
| $310,000   Expected $41,000| |     the next stage's edge
| + Add deal                 | |
+----------------------------+ |
+----------------------------+ |
| $36,000                (.) | |     (.) the card's menu
| Deal name                  | |
| Org                        | |
| Contact                    | |
| 5%                  Date   | |
+----------------------------+ +--
```

Each column is the window's width less 40px, so the next column's edge shows 24px wide past a 16px margin. The board totals sit under the title on one line, wrapping to two if they don't fit. The stage strip holds the six names as chips: the current one a pill in its stage color with that stage's text color, the others in muted ink. It scrolls sideways by itself if the names don't fit, and keeps the current one in view. Below it, the current column's header and cards fill the rest of the screen above the bottom bar.

### Medium and wide

The columns sit side by side as above. When they don't all fit, the board scrolls sideways under the fixed page header, with the scrollbar in the Quiet line color.

## Frontend

- **Board figures:** worked out in the browser from the deals list, so they change as a card lands. They use the same formula as the backend, with a unit test on each side using the same cases.
- **Dragging:** with a mouse, a 6px move starts a drag, so a click still opens the deal. By touch, a press held for 250ms without moving more than 5px picks the card up, so a scroll or swipe is never a drag, and a tap still opens the deal. These are dnd-kit's mouse and touch sensors. Cards keep the browser's own scrolling for touches that aren't a hold, and while a card is held near the edge of the board, the board scrolls toward the next stage. Keyboard dragging comes from dnd-kit's keyboard sensor. Cards are memoized to stay smooth at 500 deals, and a card's text is memoized apart from the card, so the cards that slide aside during a drag only redraw their position. Columns aren't virtualized, because that conflicts with dropping a card anywhere. Each column is a droppable, and the board has one draggable that's pointed at a card as it's picked up. While a card is dragged, the others slide apart around a pale slot showing where it will land, and the gap closes behind it. `@dnd-kit/sortable` was dropped: its per-card hooks re-render every card each time a drag crosses a card, which took 241ms at 500 deals. The longest task on this board is under 60ms, and about 150ms with the CPU slowed threefold, which keeps it under the limit on CI's two-core runner.
- **The card's menu:** one Radix dropdown menu for the whole board, opened at the card whose button was pressed, rather than a menu on each card, so 500 cards stay quick to drag. The button on each card is a plain button inside the memoized card. Move up and Move down use `POST /deals/{id}/move` with the `before_deal_id` that puts the deal one place up or down, and Move to sends the new stage with the first card of that column as `before_deal_id`, so every move from the menu goes through the same code as a drop, instant update and rollback included.
- **The compact board:** the same board, with CSS scroll snapping that settles on one column at a time. The stage strip follows the scroll position, and tapping a name scrolls that column into view. Turning the device keeps the column that was in view.
