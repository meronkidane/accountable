import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CHANGED_RECORD, META, SAMPLE_RECORD, mockApi, renderApp, user } from "../../test-utils";
import type { ContactDetail } from "../queries";
import { Contact } from "./Contact";

const SAM: ContactDetail = {
  ...CHANGED_RECORD,
  id: 11,
  name: "Sam Carter",
  email: "sam@harborpine.com",
  phone: "555-0100",
  job_title: "Buyer",
  organization_id: 1,
  organization_name: "Harbor & Pine",
  status: "qualified",
  deals: [{ id: 5, name: "Annual support", stage: "won", value: 36000, close_date: "2026-12-18" }],
};

const LONER: ContactDetail = {
  ...SAM,
  ...SAMPLE_RECORD,
  name: "Ada Lin",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  deals: [],
};

const READS = {
  "GET /meta": META,
  "GET /organizations": [{ id: 1, name: "Harbor & Pine" }],
  "GET /contacts": [],
  "GET /contacts/11/timeline?limit=50&offset=0": { entries: [], total: 0 },
};

function show(record: unknown, route = "/contacts/11", extra: Record<string, unknown> = {}) {
  const calls = mockApi({ ...READS, "GET /contacts/11": record, ...extra });
  renderApp(<Contact />, { path: "/contacts/:id", route });
  return calls;
}

function panel(name: string) {
  return within(screen.getByRole("region", { name }));
}

describe("a contact's page", () => {
  it("shows their name, status and details", async () => {
    show(SAM);
    expect(await screen.findByRole("heading", { level: 1, name: "Sam Carter" })).toBeTruthy();
    expect(screen.getByText("Qualified")).toBeTruthy();
    const details = panel("Details");
    expect(details.getByRole("link", { name: "Harbor & Pine" }).getAttribute("href")).toBe("/organizations/1");
    expect(details.getByText("Buyer")).toBeTruthy();
    expect(details.getByRole("link", { name: "sam@harborpine.com" }).getAttribute("href")).toBe(
      "mailto:sam@harborpine.com",
    );
    expect(details.getByText("555-0100")).toBeTruthy();
  });

  it("lists their deals, linked to the deal", async () => {
    show(SAM);
    await screen.findByRole("heading", { level: 1, name: "Sam Carter" });
    const deals = panel("Deals");
    expect(deals.getByRole("link", { name: "Annual support" }).getAttribute("href")).toBe("/deals/5");
    expect(deals.getByText("$36,000")).toBeTruthy();
    expect(deals.getByText("Won")).toBeTruthy();
  });

  it("says None and nothing yet when there's nothing to show", async () => {
    show(LONER);
    await screen.findByRole("heading", { level: 1, name: "Ada Lin" });
    expect(panel("Details").getAllByText("None")).toHaveLength(4);
    expect(panel("Deals").getByText("No deals yet.")).toBeTruthy();
    expect(await screen.findByText("Nothing logged yet.")).toBeTruthy();
  });

  it("opens the edit form and the add deal form", async () => {
    show(SAM);
    await user().click(await screen.findByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("dialog", { name: "Edit contact" })).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user().click(panel("Deals").getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeTruthy();
  });

  it("goes back to the list once deleted", async () => {
    show(SAM, "/contacts/11", {
      "GET /contacts/11/delete-impact": { deals: 1, activities: 0 },
      "DELETE /contacts/11": () => ({ status: 204, body: null }),
    });
    await user().click(await screen.findByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("button", { name: "Delete contact" });
    await waitFor(() => expect((confirm as HTMLButtonElement).disabled).toBe(false));
    await user().click(confirm);
    expect((await screen.findByTestId("elsewhere")).textContent).toBe("/contacts");
  });

  it("says they no longer exist when the backend can't find them", async () => {
    mockApi(READS);
    renderApp(<Contact />, { path: "/contacts/:id", route: "/contacts/11" });
    expect(await screen.findByRole("heading", { name: "This contact no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Contacts" }).getAttribute("href")).toBe("/contacts");
  });

  it("says they no longer exist for an address that can't be one", async () => {
    const calls = show(SAM, "/contacts/0");
    expect(await screen.findByRole("heading", { name: "This contact no longer exists" })).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it("offers Try again when they can't be read", async () => {
    let fail = true;
    show(() => (fail ? { status: 500, body: { detail: "Broken" } } : { body: SAM }));
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sam Carter" })).toBeTruthy();
  });
});

describe("who added and changed it", () => {
  it("shows who added it and who last changed it", async () => {
    show(SAM);
    await screen.findByRole("heading", { level: 1, name: "Sam Carter" });
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.getByText("Added")).toBeTruthy();
    expect(details.getByText("Dana Reyes, Oct 31, 2026")).toBeTruthy();
    expect(details.getByText("Last changed")).toBeTruthy();
    expect(details.getByText("Sam Carter, Nov 2, 2026")).toBeTruthy();
  });

  it("says sample data, and leaves out Last changed when it hasn't changed", async () => {
    show(LONER);
    await screen.findByRole("heading", { level: 1 });
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.getByText("Sample data, Oct 31, 2026")).toBeTruthy();
    expect(details.queryByText("Last changed")).toBeNull();
  });
});

describe("a contact's page on a phone", () => {
  it("makes the phone number a tel: link and the email a mailto: link, in every layout (R9)", async () => {
    show(SAM);
    await screen.findByRole("region", { name: "Details" });
    const details = panel("Details");
    expect(details.getByRole("link", { name: "555-0100" }).getAttribute("href")).toBe("tel:5550100");
    expect(details.getByRole("link", { name: "sam@harborpine.com" }).getAttribute("href")).toBe(
      "mailto:sam@harborpine.com",
    );
  });

  it("puts Edit and Delete in a More menu beside the title in the compact layout (R7)", async () => {
    show(SAM);
    const more = await screen.findByRole("button", { name: "More for Sam Carter" });
    expect(more.parentElement!.className).toContain("md:hidden");
    expect(screen.getByRole("button", { name: "Edit" }).parentElement!.className).toContain("max-md:hidden");
    await user().click(more);
    await user().click(screen.getByRole("menuitem", { name: "Edit" }));
    expect(await screen.findByRole("dialog", { name: "Edit contact" })).toBeTruthy();
  });

  it("stacks the details, the deals and the timeline in one column in the compact layout", async () => {
    show(SAM);
    const details = (await screen.findByRole("region", { name: "Details" })).parentElement!;
    expect(details.parentElement!.className).toContain("grid-cols-1");
    expect(details.parentElement!.className).toContain("lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]");
  });
});
