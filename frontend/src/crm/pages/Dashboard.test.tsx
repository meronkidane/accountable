import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mockApi, renderApp, user } from "../../test-utils";
import type { Dashboard as Figures, FollowUp, TimelineEntry } from "../queries";
import { Dashboard } from "./Dashboard";

// Far ahead, so the figures never count as yesterday's and get read again.
const TODAY = "2999-11-15";

const FOLLOW_UP: FollowUp = {
  id: 21,
  description: "Send the proposal",
  follow_up_date: "2999-11-10",
  overdue: true,
  about: { kind: "deal", id: 5, name: "Annual support" },
};

const DUE_TODAY: FollowUp = {
  id: 22,
  description: "Call back",
  follow_up_date: TODAY,
  overdue: false,
  about: { kind: "contact", id: 11, name: "Sam Carter" },
};

const RECENT: TimelineEntry = {
  kind: "activity",
  id: 9,
  at: "2999-11-14T15:20:00Z",
  type: "call",
  description: "Talked through pricing",
  follow_up_date: null,
  follow_up_done: false,
  about: { kind: "contact", id: 11, name: "Sam Carter" },
};

const FIGURES: Figures = {
  today: TODAY,
  overdue_follow_ups: 1,
  late_deals: 2,
  revenue_this_month: 48000,
  revenue_last_month: 12500,
  deals_won_this_month: 3,
  deals_won_last_month: 1,
  open_pipeline: 120000,
  open_deals: 4,
  expected_revenue: 42000,
  expected_share: 35,
  months: [
    { month: "2999-10", label: "Oct", revenue: 12500, deals: 1 },
    { month: "2999-11", label: "Nov", revenue: 48000, deals: 3 },
  ],
  band: [
    { stage: "new", value: 20000, count: 1 },
    { stage: "qualified", value: 30000, count: 1 },
    { stage: "proposal", value: 40000, count: 1 },
    { stage: "negotiation", value: 30000, count: 1 },
  ],
  funnel: [
    { stage: "new", value: 200000, carried: null },
    { stage: "qualified", value: 150000, carried: 75 },
    { stage: "proposal", value: 90000, carried: 60 },
    { stage: "negotiation", value: 60000, carried: 67 },
    { stage: "won", value: 48000, carried: 80 },
  ],
  follow_ups: { overdue: 1, upcoming: 1, items: [FOLLOW_UP, DUE_TODAY] },
  recent: [RECENT],
};

const NOTHING_YET: Figures = {
  ...FIGURES,
  overdue_follow_ups: 0,
  late_deals: 0,
  revenue_this_month: 0,
  revenue_last_month: 0,
  deals_won_this_month: 0,
  deals_won_last_month: 0,
  open_pipeline: 0,
  open_deals: 0,
  expected_revenue: 0,
  expected_share: 0,
  months: FIGURES.months.map((month) => ({ ...month, revenue: 0, deals: 0 })),
  band: FIGURES.band.map((stage) => ({ ...stage, value: 0, count: 0 })),
  funnel: FIGURES.funnel.map((stage) => ({ ...stage, value: 0 })),
  follow_ups: { overdue: 0, upcoming: 0, items: [] },
  recent: [],
};

function show(figures: unknown, extra: Record<string, unknown> = {}) {
  const calls = mockApi({ "GET /dashboard": figures, ...extra });
  renderApp(<Dashboard />, { path: "/", route: "/" });
  return calls;
}

function section(name: string) {
  return within(screen.getByRole("region", { name }));
}

describe("the dashboard", () => {
  it("sums up what's overdue and running late", async () => {
    show(FIGURES);
    expect((await screen.findByTestId("summary")).textContent).toBe("1 follow-up overdue and 2 deals running late.");
  });

  it("says when nothing is overdue or late", async () => {
    show(NOTHING_YET);
    expect((await screen.findByTestId("summary")).textContent).toBe("No follow-ups overdue and no deals running late.");
  });

  it("shows revenue won this month against last, linked to the won deals", async () => {
    show(FIGURES);
    await screen.findByTestId("summary");
    expect(screen.getByTestId("revenue-this-month").textContent).toBe("$48,000");
    expect(screen.getByTestId("revenue-last-month").textContent).toBe("October $12,500");
    const link = section("Revenue won").getByRole("link", { name: /Revenue won in November/ });
    expect(link.getAttribute("href")).toBe("/deals?stage=won&sort=close_date&dir=desc");
  });

  it("shows the open pipeline and expected revenue, linked to the pipeline", async () => {
    show(FIGURES);
    await screen.findByTestId("summary");
    const strip = section("Open pipeline");
    const pipeline = strip.getByRole("link", { name: /Open pipeline/ });
    expect(pipeline.textContent).toContain("$120,000");
    expect(pipeline.textContent).toContain("4 open deals");
    expect(pipeline.getAttribute("href")).toBe("/pipeline");
    const expected = strip.getByRole("link", { name: /Expected revenue/ });
    expect(expected.textContent).toContain("$42,000");
    expect(expected.textContent).toContain("35% of open pipeline");
  });

  it("counts deals won this month against last", async () => {
    show(FIGURES);
    await screen.findByTestId("summary");
    expect(screen.getByTestId("deals-this-month").textContent).toBe("3");
    expect(screen.getByTestId("deals-last-month").textContent).toBe("October 1");
    expect(section("Deals won").getByRole("link", { name: "Deals won in November" })).toBeTruthy();
  });

  it("explains the empty charts before anything is won or added", async () => {
    show(NOTHING_YET);
    await screen.findByTestId("summary");
    expect(screen.getByText("Revenue will show here once you've won a deal.")).toBeTruthy();
    expect(screen.getByText("Wins will show here month by month.")).toBeTruthy();
    expect(screen.getByText("Deals will show here once you've added some.")).toBeTruthy();
    expect(screen.getByText("No follow-ups due.")).toBeTruthy();
    expect(screen.getByText("Nothing has happened yet.")).toBeTruthy();
  });

  it("lists follow-ups with what they're about and when they're due", async () => {
    show(FIGURES);
    await screen.findByTestId("summary");
    expect(screen.getByTestId("follow-up-counts").textContent).toBe("1 overdue, 1 upcoming");
    const [overdue, dueToday] = screen.getAllByTestId("follow-up").map((item) => within(item));
    expect(overdue.getByText("Send the proposal")).toBeTruthy();
    expect(overdue.getByRole("link", { name: "Annual support" }).getAttribute("href")).toBe("/deals/5");
    expect(overdue.getByText("Overdue")).toBeTruthy();
    expect(overdue.getByText("Nov 10")).toBeTruthy();
    expect(dueToday.getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/11");
    expect(dueToday.queryByText("Overdue")).toBeNull();
    expect(dueToday.getByText("Today")).toBeTruthy();
  });

  it("marks a follow-up done when it's ticked", async () => {
    let ticked = false;
    const afterTick = { ...FIGURES, follow_ups: { overdue: 0, upcoming: 1, items: [DUE_TODAY] } };
    const calls = show(() => ({ body: ticked ? afterTick : FIGURES }), {
      "PATCH /activities/21": () => {
        ticked = true;
        return { body: { id: 21 } };
      },
    });
    await user().click(await screen.findByRole("checkbox", { name: "Mark Send the proposal done" }));
    await waitFor(() => expect(screen.queryByText("Send the proposal")).toBeNull());
    expect(calls).toContainEqual({ method: "PATCH", path: "/activities/21", body: { follow_up_done: true } });
  });

  it("lists recent activity, linked to what it's about", async () => {
    show(FIGURES);
    await screen.findByTestId("summary");
    const [entry] = screen.getAllByTestId("recent-entry").map((item) => within(item));
    expect(entry.getByText("Talked through pricing")).toBeTruthy();
    expect(entry.getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/11");
    expect(entry.getByText(/Nov 14, \d+:20 [AP]M/)).toBeTruthy();
  });

  it("offers Try again when the figures can't be read", async () => {
    let fail = true;
    show(() => (fail ? { status: 500, body: { detail: "Broken" } } : { body: FIGURES }));
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    expect(screen.queryByTestId("summary")).toBeNull();
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("summary")).toBeTruthy();
  });
});

describe("the dashboard on a phone", () => {
  const MANY: Figures = {
    ...FIGURES,
    follow_ups: {
      overdue: 0,
      upcoming: 16,
      items: Array.from({ length: 16 }, (_, index) => ({
        ...FOLLOW_UP,
        id: 100 + index,
        description: `Call ${index}`,
      })),
    },
  };

  /** The panels' order in the compact layout, from their order classes. */
  function compactOrder() {
    const orderOf = (element: Element) => Number(/max-md:order-(\d)/.exec(element.className)?.[1] ?? 99);
    return [...document.querySelectorAll("[class*='max-md:order-']")]
      .sort((a, b) => orderOf(a) - orderOf(b))
      .map((element) => element.getAttribute("aria-label") ?? element.textContent ?? "");
  }

  it("stacks the panels in H10's order", async () => {
    show(FIGURES);
    await screen.findByTestId("summary");
    const starts = ["Revenue won in November", "Deals won in November", "Follow-ups", "Revenue won, last 12"];
    const order = compactOrder();
    starts.forEach((start, index) => expect(order[index].startsWith(start)).toBe(true));
    expect(order[4].startsWith("New$20,000")).toBe(true);
    expect(order.slice(5)).toEqual(["Deals won", "Sales funnel", "Recent activity"]);
  });

  it("gives this month's deals won a row beside the open pipeline and expected revenue", async () => {
    show(FIGURES);
    await screen.findByTestId("summary");
    const row = screen.getByRole("link", { name: /^Deals won in November3/ });
    expect(row.textContent).toBe("Deals won in November31 last month");
    expect(row.className).toContain("md:hidden");
  });

  it("shows the first 5 follow-ups, and Show all shows the rest in place", async () => {
    show(MANY);
    await screen.findByTestId("summary");
    const rows = () => screen.getAllByTestId("follow-up");
    expect(rows().filter((row) => row.className.includes("max-md:hidden"))).toHaveLength(11);
    await user().click(screen.getByRole("button", { name: "Show all 16 follow-ups" }));
    expect(rows().filter((row) => row.className.includes("max-md:hidden"))).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  });

  it("has no Show all when there are 5 or fewer", async () => {
    show(FIGURES);
    await screen.findByTestId("summary");
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  });
});
