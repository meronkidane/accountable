import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CHANGED_RECORD, META, SAMPLE_RECORD, mockApi, renderApp, user } from "../../test-utils";
import { setScreen } from "../../test-screen";
import type { OrganizationDetail } from "../queries";
import { Organization } from "./Organization";

const HARBOR: OrganizationDetail = {
  ...CHANGED_RECORD,
  id: 1,
  name: "Harbor & Pine",
  website: "https://harborpine.com",
  industry: "Retail",
  notes: "Met at the trade fair.",
  contacts: [{ id: 11, name: "Sam Carter", job_title: "Buyer", status: "customer" }],
  deals: [{ id: 5, name: "Annual support", stage: "proposal", value: 36000, close_date: "2026-12-18" }],
};

const EMPTY: OrganizationDetail = {
  ...SAMPLE_RECORD,
  id: 1,
  name: "Quiet Co",
  website: null,
  industry: null,
  notes: null,
  contacts: [],
  deals: [],
};

const TIMELINE = "GET /organizations/1/timeline?limit=50&offset=0";
const READS = {
  "GET /meta": META,
  "GET /organizations": [{ id: 1, name: "Harbor & Pine" }],
  "GET /contacts": [],
  [TIMELINE]: { entries: [], total: 0 },
};

function show(record: unknown, route = "/organizations/1", extra: Record<string, unknown> = {}) {
  const calls = mockApi({ ...READS, "GET /organizations/1": record, ...extra });
  renderApp(<Organization />, { path: "/organizations/:id", route });
  return calls;
}

function panel(name: string) {
  return within(screen.getByRole("region", { name }));
}

describe("an organization's page", () => {
  it("shows its name and details", async () => {
    show(HARBOR);
    expect(await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" })).toBeTruthy();
    const details = panel("Details");
    expect(details.getByRole("link", { name: "harborpine.com" }).getAttribute("href")).toBe("https://harborpine.com");
    expect(details.getByText("Retail")).toBeTruthy();
    expect(details.getByText("Met at the trade fair.")).toBeTruthy();
  });

  it("lists its contacts and deals, linked to their pages", async () => {
    show(HARBOR);
    await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" });
    const contacts = panel("Contacts");
    expect(contacts.getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/11");
    expect(contacts.getByText("Buyer")).toBeTruthy();
    expect(contacts.getByText("Customer")).toBeTruthy();
    const deals = panel("Deals");
    expect(deals.getByRole("link", { name: "Annual support" }).getAttribute("href")).toBe("/deals/5");
    expect(deals.getByText("$36,000")).toBeTruthy();
    expect(deals.getByText("Proposal")).toBeTruthy();
  });

  it("says None and nothing yet when there's nothing to show", async () => {
    show(EMPTY);
    await screen.findByRole("heading", { level: 1, name: "Quiet Co" });
    expect(panel("Details").getAllByText("None")).toHaveLength(2);
    expect(panel("Contacts").getByText("No contacts yet.")).toBeTruthy();
    expect(panel("Deals").getByText("No deals yet.")).toBeTruthy();
    expect(await screen.findByText("Nothing has happened here yet.")).toBeTruthy();
  });

  it("opens the edit form filled in", async () => {
    show(HARBOR);
    await user().click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
    expect((within(dialog).getByLabelText(/Name/) as HTMLInputElement).value).toBe("Harbor & Pine");
  });

  it("adds a contact or a deal from its panels", async () => {
    show(HARBOR);
    await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" });
    await user().click(panel("Contacts").getByRole("button", { name: "Add contact" }));
    expect(await screen.findByRole("dialog", { name: "Add contact" })).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user().click(panel("Deals").getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeTruthy();
  });

  it("goes back to the list once deleted", async () => {
    const calls = show(HARBOR, "/organizations/1", {
      "GET /organizations/1/delete-impact": { contacts: 1, deals: 1 },
      "DELETE /organizations/1": () => ({ status: 204, body: null }),
    });
    await user().click(await screen.findByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("button", { name: "Delete organization" });
    await waitFor(() => expect((confirm as HTMLButtonElement).disabled).toBe(false));
    await user().click(confirm);
    expect((await screen.findByTestId("elsewhere")).textContent).toBe("/organizations");
    expect(calls.some((call) => call.method === "DELETE")).toBe(true);
  });

  it("says it no longer exists when the backend can't find it", async () => {
    mockApi(READS);
    renderApp(<Organization />, { path: "/organizations/:id", route: "/organizations/1" });
    expect(await screen.findByRole("heading", { name: "This organization no longer exists" })).toBeTruthy();
    await user().click(screen.getByRole("link", { name: "Back to Organizations" }));
    expect(screen.getByTestId("elsewhere").textContent).toBe("/organizations");
  });

  it("says it no longer exists for an address that can't be one, without asking the backend", async () => {
    const calls = show(HARBOR, "/organizations/abc");
    expect(await screen.findByRole("heading", { name: "This organization no longer exists" })).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it("offers Try again when it can't be read", async () => {
    let fail = true;
    show(() => (fail ? { status: 500, body: { detail: "Broken" } } : { body: HARBOR }));
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" })).toBeTruthy();
  });
});

describe("who added and changed it", () => {
  it("shows who added it and who last changed it", async () => {
    show(HARBOR);
    await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" });
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.getByText("Added")).toBeTruthy();
    expect(details.getByText("Dana Reyes, Oct 31, 2026")).toBeTruthy();
    expect(details.getByText("Last changed")).toBeTruthy();
    expect(details.getByText("Sam Carter, Nov 2, 2026")).toBeTruthy();
  });

  it("says sample data, and leaves out Last changed when it hasn't changed", async () => {
    show(EMPTY);
    await screen.findByRole("heading", { level: 1 });
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.getByText("Sample data, Oct 31, 2026")).toBeTruthy();
    expect(details.queryByText("Last changed")).toBeNull();
  });
});

describe("an organization's page on a phone", () => {
  it("puts Edit and Delete in a More menu beside the title in the compact layout (R7)", async () => {
    setScreen({ layout: "compact", touch: true });
    show(HARBOR);
    const more = await screen.findByRole("button", { name: "More for Harbor & Pine" });
    await user().click(more);
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeTruthy();
    await user().click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(await screen.findByRole("alertdialog", { name: "Delete Harbor & Pine?" })).toBeTruthy();
  });

  it("keeps Add contact and Add deal in their panels, with no Log activity button (R8)", async () => {
    setScreen({ layout: "compact", touch: true });
    show(HARBOR);
    await screen.findByRole("heading", { level: 1, name: "Harbor & Pine" });
    expect(panel("Contacts").getByRole("button", { name: "Add contact" })).toBeTruthy();
    expect(panel("Deals").getByRole("button", { name: "Add deal" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Log activity" })).toBeNull();
  });
});
