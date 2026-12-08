# Dashboard

Part of [the spec](../spec.md), which holds the problem, the product, the decisions and the [terms](../spec.md#terms) that apply here too.

## Requirements

- **H1.** A one-line summary gives the overdue follow-ups and late deals, such as "6 follow-ups overdue and 5 deals running late."
- **H2.** Four headline figures appear, each linking to where the detail lives:

| Figure | Beside it |
|---|---|
| Revenue won this month | Last month's revenue won |
| Deals won this month | Last month's deals won |
| Open pipeline (total value of open deals) | Number of open deals |
| Expected revenue | As a percentage of the open pipeline |

- **H3.** A **pipeline band** shows the four open stages as blocks sized by value, each with its name, value and deal count. It links to the Pipeline.
- **H4.** A **line chart** shows revenue won per month, and a **bar chart** shows deals won per month. Both cover the last 12 months including the current one, with months of no wins shown as zero. The current month is marked as "so far".
- **H5.** A top-down **sales funnel** shows how much value has reached each stage, narrowing from New at the top to Won at the bottom, with the percentage carried forward from the stage before. A deal counts for every stage up to the furthest one it has been in, even if it skipped some, and moving back doesn't remove it. A lost deal counts up to the furthest stage it reached before it was lost, and every deal counts for New. Won is the last step, so Lost isn't on the funnel.
- **H6.** **Follow-ups** lists every follow-up not yet done, overdue first, then upcoming by date. Each shows what it's about, its date, a link to its contact or deal, and a tick box to mark it done with one click or tap. Overdue ones carry an Overdue chip. The panel's heading shows how many are overdue and upcoming, and the panel scrolls if the list is long.
- **H7.** **Recent activity** lists the 10 newest activities and stage changes, leaving out anything dated in the future. Each links to its contact or deal.
- **H8.** Every chart and list has a designed empty state, and nothing divides by zero.
- **H9.** Each of the five questions in [the problem](../spec.md#the-problem) can be answered within two clicks of the dashboard on a laptop, and within a few taps on a phone.
- **H10.** In the compact layout everything stacks in one column, in this order: the summary line, the headline figures, Follow-ups, the revenue chart, the pipeline band, the deals-won chart, the funnel and Recent activity. Follow-ups shows the first 5, overdue first, with a "Show all 16 follow-ups" button under them that shows the rest in place. Nothing on the dashboard is left out in any layout.
- **H11.** Charts are drawn again for the space they have, never shrunk, with labels at their usual size. Whatever a chart shows on hover, such as a month's figures, also shows on a tap, and a tap elsewhere hides it.

## Screen

In the wide layout, everything fits on one screen at 1440 by 900 with no page scrolling, so what needs doing next is always in view. The page only scrolls on windows under 760px tall. Follow-ups and Recent activity each scroll by themselves.

The revenue chart is the one bold thing on this screen: a large figure over a solid Sea Green area that runs to the panel's edges. Everything around it stays quiet.

```
+-----------------------------------------------------------------------------+
| Accountable  [Dashboard]  Organizations  Contacts  Deals  Pipeline  [Search]  Oct 31, 2026  (DR) |
+-----------------------------------------------------------------------------+
Dashboard   6 follow-ups overdue and 5 deals running late.

+---------------------------------------------------+ +-----------------------+
| Revenue won in October                      $100k | | Follow-ups            |
| $84,500                                           | |   6 overdue, 10 upcoming
| September $72,000                                 | | [ ] Send revised quote|
|        solid Sea Green area under the line        | |     Overdue    Oct 12 |
+---------------------------------------------------+ |                       |
| Open pipeline  Expected revenue  [New|Qual|Pro|Neg] | +-----------------------+
+---------------------------------------------------+ | Recent activity       |
| Deals won in October 6  | Sales funnel            | | Moved from Proposal   |
| bars for 12 months      | top-down, with values   | |   to Negotiation      |
+-------------------------+-------------------------+ +-----------------------+
```

The right column is 396px wide and the left takes the rest, with 12px gaps. Under the revenue chart, the strip holds Open pipeline, Expected revenue and the pipeline band. The bottom row gives Deals won about 40% of the width and the funnel about 60%.

In this narrow column, a follow-up shows its action and a link to its contact or deal, with the organization left out. An activity shows the link and the time on its second line.

From 1024 to 1279px the wide layout keeps its two columns, with the right column at 320px, and the pipeline band moves under Open pipeline and Expected revenue, across the strip's full width, so its blocks keep room for their labels. The page scrolls when it must. On a monitor wider than 1600px the dashboard stays 1600px wide, in the middle.

### Medium

```
Dashboard   6 follow-ups overdue and 5 deals running late.
+-----------------------------------------------------+
| Revenue won in October   (full width)               |
+-----------------------------------------------------+
| Open pipeline   Expected revenue                    |
| [New        |Qualified     |Proposal   |Negotiation] |
+--------------------------+--------------------------+
| Follow-ups               | Recent activity          |
+--------------------------+--------------------------+
| Deals won in October     | Sales funnel             |
+--------------------------+--------------------------+
```

The revenue chart and the strip run the full width, with the pipeline band under the two figures, then Follow-ups and Recent activity side by side, each scrolling by itself at 360px tall, then the two smaller charts side by side, with the funnel's line under its title rather than beside it, as below 1280px in the wide layout too. The page scrolls.

### Compact

```
Dashboard
6 follow-ups overdue and
5 deals running late.

+--------------------------+
| Revenue won in October   |
| $84,500                  |
| September $72,000        |
+--------------------------+
| Deals won              6 |   one row each: label, figure,
| Open pipeline $1,240,000 |   and what's beside it underneath
| Expected revenue $369,500 |
+--------------------------+
| Follow-ups               |
| [ ] Send revised quote   |
|     Overdue       Oct 12 |
| Show all 16 follow-ups   |
+--------------------------+
| Revenue won, 12 months   |
| solid Sea Green area     |
+--------------------------+
| Pipeline band            |
| Deals won   | Funnel     |   each its own panel, stacked
| Recent activity          |
+--------------------------+
```

The summary line wraps, at Instrument Serif 20/28. The revenue figure leads the page in its own panel at JetBrains Mono 40/48, with last month's beside it in muted ink, and the revenue chart moves to its own panel further down, under Follow-ups, titled "Revenue won, last 12 months". The other three headline figures share one panel as three rows, each with its label on the left, its figure on the right at 24/30, and what's beside it in H2 in muted ink under the figure. Every figure keeps its link. Each panel spans the width with 12px between panels, and the page scrolls. Follow-ups and Recent activity don't scroll by themselves in this layout, so there's only ever one thing scrolling.

## Charts

- **Line chart:** a 2px line in the Won fill color (Midnight in light mode, Sea Mist in dark mode) over a solid Sea Green area that runs to the panel's left, right and bottom edges. The fill brings in the brand's primary color without losing the line. The money axis sits inside the panel on the right, and the month labels sit on the fill, in Midnight in both modes, because Sea Mist on Sea Green is only 1.3:1. A money label that sits on the fill is in Midnight too, and one above it is in ink. The revenue figure sits at the top left on a backing in the panel color, so grid lines don't run through it.
- **Line's current month:** the last segment is dashed, so an unfinished month doesn't look like a fall in sales.
- **Bar chart:** thin bars in the Won fill color with 4px rounded tops. The current month uses the Won, this month token, labeled "so far".
- **Sales funnel:** stacked segments narrowing from top to bottom, in stage colors, with 2px gaps and softly rounded corners. The top edge of each segment is as wide as the value that reached it, and the last segment tapers a little further so the shape ends in a neat spout. Each stage name sits inside its segment in the stage's text color. Its full value sits to the right in ink, joined by a dotted leader line. The percentage carried forward sits in a pill, in the Pill token, level with the join between two stages, because it describes the step between them. Build it with Recharts' `FunnelChart` and a custom `shape`.
- **Pipeline band:** compact blocks, 76px tall, sized by value with 2px gaps. A small stage keeps a minimum width so its label still fits.
- **All charts:** one axis per chart, so revenue and deal count are never on the same one. Quiet horizontal grid lines only, in the Grid line token. Direct labels on the current month only, which is usually the highest in the sample data. Text is in ink, never the series color. Each chart has a tooltip on hover and on tap.
- **Money on axes:** shortened with the currency, such as `$40k` and `$1.2M`.
- **In the compact and medium layouts:** the line and bar charts keep all 12 months, labeling every third month and the current one, and the line chart is 200px tall in the compact layout. The money axis keeps three or four ticks. The funnel spans the panel, with its values in a 96px column on the right and the shares carried forward beside them, and a stage name that doesn't fit its segment sits above its value instead, in ink at 12px. No segment is ever drawn wider than the room left of the values. In the compact layout the pipeline band becomes one bar 24px tall, still in four blocks sized by value, with a list under it giving each stage's color as a small swatch beside its name, then its value and deal count, so every color has its stage's name beside it. The bar and list link to the Pipeline as the band does.
- **Tooltips by touch:** a tap on a point, bar or funnel segment shows the same tooltip as hovering, and it stays until a tap elsewhere. The tooltip is kept inside the window.
