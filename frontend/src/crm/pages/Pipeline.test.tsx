import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, user } from "../../test-utils";
import { setScreen } from "../../test-screen";
import type { Deal, Stage } from "../queries";
import { Pipeline } from "./Pipeline";

function deal(id: number, name: string, stage: Stage, value: number, probability: number): Deal {
  return {
    id,
    name,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value,
    probability,
    expected_revenue: Math.round((value * probability) / 100),
    close_date: "2999-06-30",
    position: 0,
  };
}

const DEALS = [
  deal(1, "Annual support", "proposal", 36000, 40),
  deal(2, "Fit-out", "new", 10000, 5),
  deal(3, "Pilot", "won", 20000, 100),
];

function show(deals: unknown) {
  mockApi({ "GET /deals": deals, "GET /meta": META, "GET /organizations": [], "GET /contacts": [] });
  renderApp(<Pipeline />, { path: "/pipeline", route: "/pipeline" });
}

describe("the pipeline page", () => {
  it("totals the open deals and what they're expected to bring in", async () => {
    show(DEALS);
    expect((await screen.findByTestId("board-value")).textContent).toBe("$46,000");
    expect(screen.getByTestId("board-expected").textContent).toBe("$14,900");
  });

  it("shows each deal in its stage's column", async () => {
    show(DEALS);
    const proposal = await screen.findByRole("region", { name: "Proposal" });
    expect(within(proposal).getByText("Annual support")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "New" })).getByText("Fit-out")).toBeTruthy();
  });

  it("invites adding the first deal when there are none", async () => {
    show([]);
    expect(await screen.findByText("No deals yet. Add the first one.")).toBeTruthy();
    expect(screen.getByTestId("board-value").textContent).toBe("$0");
  });

  it("adds a deal straight into the chosen stage", async () => {
    show(DEALS);
    await user().click(await screen.findByRole("button", { name: "Add deal to Negotiation" }));
    const dialog = await screen.findByRole("dialog", { name: "Add deal" });
    expect(within(dialog).getByText("Negotiation")).toBeTruthy();
    await user().click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("leaves the totals out and offers Try again when the deals can't be read", async () => {
    let fail = true;
    show(() => (fail ? { status: 500, body: { detail: "Broken" } } : { body: DEALS }));
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    expect(screen.queryByTestId("board-value")).toBeNull();
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect((await screen.findByTestId("board-value")).textContent).toBe("$46,000");
  });
});

describe("the pipeline page on a phone", () => {
  it("shows the stage strip above the board in the compact layout, and not in the others (P12)", async () => {
    setScreen({ layout: "compact", touch: true });
    show(DEALS);
    const strip = await screen.findByRole("navigation", { name: "Stages" });
    expect(within(strip).getAllByRole("button")).toHaveLength(6);
  });

  it("leaves the strip out in the medium layout", async () => {
    setScreen({ layout: "medium", touch: true });
    show(DEALS);
    await screen.findByRole("region", { name: "Proposal" });
    expect(screen.queryByRole("navigation", { name: "Stages" })).toBeNull();
  });

  it("keeps both totals, on a line of their own under the title in the compact layout", async () => {
    setScreen({ layout: "compact", touch: true });
    show(DEALS);
    const value = await screen.findByTestId("board-value");
    expect(value.textContent).toBe("$46,000");
    expect(screen.getByTestId("board-expected").textContent).toBe("$14,900");
    expect(value.closest(".max-md\\:basis-full")).not.toBeNull();
  });
});
