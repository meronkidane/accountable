import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, setScreen, user } from "../../test-utils";
import type { Deal, Stage } from "../queries";
import { Deals } from "./Deals";

const LONG_AGO = "2020-01-15";
const FAR_AHEAD = "2999-06-30";

function deal(id: number, name: string, stage: Stage, extra: Partial<Deal> = {}): Deal {
  return {
    id,
    name,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: 10000,
    probability: 40,
    expected_revenue: 4000,
    close_date: FAR_AHEAD,
    position: 0,
    ...extra,
  };
}

const SUPPORT = deal(5, "Annual support", "proposal", {
  organization_id: 1,
  organization_name: "Harbor & Pine",
  main_contact_id: 11,
  main_contact_name: "Sam Carter",
  value: 36000,
  probability: 33,
  expected_revenue: 11880,
  close_date: LONG_AGO,
});
const WON = deal(6, "Fit-out", "won", { value: 20000, probability: 100, expected_revenue: 20000 });
const LOST = deal(7, "Pilot", "lost", { close_date: LONG_AGO, probability: 0, expected_revenue: 0 });
const ROWS = [SUPPORT, WON, LOST];

function show(rows: unknown, route = "/deals") {
  mockApi({ "GET /deals": rows, "GET /meta": META, "GET /organizations": [], "GET /contacts": [] });
  renderApp(<Deals />, { path: "/deals", route });
}

function rowFor(name: string) {
  return within(screen.getByRole("link", { name }).closest("tr")!);
}

function names() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("link")[0].textContent);
}

describe("the deals page", () => {
  it("lists each deal with its figures", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Annual support" });
    const row = rowFor("Annual support");
    expect(row.getByText("Harbor & Pine")).toBeTruthy();
    expect(row.getByText("Sam Carter")).toBeTruthy();
    expect(row.getByText("Proposal")).toBeTruthy();
    expect(row.getByText("$36,000")).toBeTruthy();
    expect(row.getByText("33%")).toBeTruthy();
    expect(row.getByText("$11,880")).toBeTruthy();
    expect(row.getByText("Jan 15, 2020")).toBeTruthy();
  });

  it("says None where a deal has no organization or contact", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Fit-out" });
    expect(rowFor("Fit-out").getAllByText("None")).toHaveLength(2);
  });

  it("marks open deals past their close date as late, and only those", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Annual support" });
    expect(rowFor("Annual support").getByText("Late")).toBeTruthy();
    expect(rowFor("Pilot").queryByText("Late")).toBeNull();
    expect(rowFor("Fit-out").queryByText("Late")).toBeNull();
  });

  it("leaves expected revenue out for closed deals", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Fit-out" });
    expect(rowFor("Fit-out").getAllByText("$20,000")).toHaveLength(1);
  });

  it("lists the soonest close date first", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Fit-out" });
    expect(names().at(-1)).toBe("Fit-out");
  });

  it("sorts by any column, such as stage in pipeline order or value", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Fit-out" });
    await user().click(screen.getByRole("button", { name: "Stage" }));
    expect(names()).toEqual(["Annual support", "Fit-out", "Pilot"]);
    await user().click(screen.getByRole("button", { name: "Value" }));
    expect(names()).toEqual(["Pilot", "Fit-out", "Annual support"]);
    for (const header of ["Organization", "Main contact", "Probability", "Expected revenue", "Name"]) {
      await user().click(screen.getByRole("button", { name: header }));
    }
    expect(names()).toEqual(["Annual support", "Fit-out", "Pilot"]);
  });

  it("finds deals by organization, contact or stage", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Fit-out" });
    await user().type(screen.getByRole("searchbox", { name: "Search deals" }), "harbor");
    expect(names()).toEqual(["Annual support"]);
    await user().clear(screen.getByRole("searchbox", { name: "Search deals" }));
    await user().type(screen.getByRole("searchbox", { name: "Search deals" }), "lost");
    expect(names()).toEqual(["Pilot"]);
  });

  it("shows only one stage when the address asks, with a way back to every stage", async () => {
    show(ROWS, "/deals?stage=won");
    await screen.findByRole("link", { name: "Fit-out" });
    expect(names()).toEqual(["Fit-out"]);
    const clear = screen.getByRole("button", { name: "Show every stage" });
    expect(clear.textContent).toBe("Won deals only");
    await user().click(clear);
    expect(names()).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Show every stage" })).toBeNull();
  });

  it("ignores a stage it doesn't know", async () => {
    show(ROWS, "/deals?stage=maybe");
    await screen.findByRole("link", { name: "Fit-out" });
    expect(names()).toHaveLength(3);
  });

  it("offers to clear a stage filter that matches nothing", async () => {
    show([SUPPORT], "/deals?stage=won");
    expect(await screen.findByText("No deals match.")).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Clear search" }));
    expect(names()).toEqual(["Annual support"]);
  });

  it("invites adding the first deal when there are none", async () => {
    show([]);
    expect(await screen.findByText("No deals yet. Add the first one.")).toBeTruthy();
  });

  it("opens the add and edit forms", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Annual support" });
    await user().click(screen.getAllByRole("button", { name: "Add deal" })[0]);
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    await user().click(screen.getByRole("button", { name: "Edit Annual support" }));
    expect(await screen.findByRole("dialog", { name: "Edit deal" })).toBeTruthy();
  });

  it("asks before deleting a deal", async () => {
    mockApi({
      "GET /deals": ROWS,
      "GET /deals/5/delete-impact": { activities: 1, stage_changes: 2, won: false, value: 36000 },
    });
    renderApp(<Deals />, { path: "/deals", route: "/deals" });
    await user().click(await screen.findByRole("button", { name: "Delete Annual support" }));
    expect(await screen.findByRole("alertdialog", { name: "Delete Annual support?" })).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("offers Try again when the list can't be read", async () => {
    let fail = true;
    show(() => (fail ? { status: 500, body: { detail: "Broken" } } : { body: ROWS }));
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Annual support" })).toBeTruthy();
  });
});

describe("the deals page on other screens", () => {
  it("lists each deal with its organization, stage, value and close date in the compact layout", async () => {
    setScreen({ layout: "compact" });
    show([WON]);
    const item = await screen.findByRole("link", { name: /Fit-out/ });
    expect(item.textContent).toBe("Fit-outWonNo organization$20,000Jun 30, 2999");
  });

  it("gives a late deal's item the Late chip and the late tint", async () => {
    setScreen({ layout: "compact" });
    show(ROWS);
    const late = (await screen.findByRole("link", { name: /Annual support/ })).closest("li")!;
    expect(within(late).getByText("Late")).toBeTruthy();
    expect(late.dataset.tone).toBe("late");
    expect(screen.getByRole("link", { name: /Fit-out/ }).closest("li")!.dataset.tone).toBeUndefined();
  });

  it("leaves Main contact, Probability and Expected revenue out of the medium layout (T11)", async () => {
    show(ROWS);
    await screen.findByRole("table");
    const wideOnly = screen
      .getAllByRole("columnheader")
      .filter((heading) => heading.className.includes("max-lg:hidden"))
      .map((heading) => heading.textContent);
    expect(wideOnly).toEqual(["Main contact", "Probability", "Expected revenue"]);
  });
});
