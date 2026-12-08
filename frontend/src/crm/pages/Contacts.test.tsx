import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, setScreen, user } from "../../test-utils";
import type { ContactRow, Status } from "../queries";
import { Contacts } from "./Contacts";

function contact(id: number, name: string, status: Status, extra: Partial<ContactRow> = {}): ContactRow {
  return {
    id,
    name,
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
    organization_name: null,
    status,
    last_activity: null,
    ...extra,
  };
}

const SAM = contact(11, "Sam Carter", "customer", {
  email: "sam@harborpine.com",
  phone: "555-0100",
  job_title: "Buyer",
  organization_id: 1,
  organization_name: "Harbor & Pine",
  last_activity: "2026-10-30T15:20:00Z",
});
const ROWS = [SAM, contact(12, "Ada Lin", "lead"), contact(13, "Bo Diaz", "lead"), contact(14, "Cy Ng", "qualified")];

function show(rows: unknown, route = "/contacts") {
  mockApi({ "GET /contacts": rows, "GET /meta": META, "GET /organizations": [] });
  renderApp(<Contacts />, { path: "/contacts", route });
}

function filter(name: RegExp) {
  return within(screen.getByRole("group", { name: "Filter by status" })).getByRole("button", { name });
}

function names() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("link")[0].textContent);
}

describe("the contacts page", () => {
  it("lists each contact with their details", async () => {
    show(ROWS);
    const row = within((await screen.findByRole("link", { name: "Sam Carter" })).closest("tr")!);
    expect(row.getByText("Harbor & Pine")).toBeTruthy();
    expect(row.getByText("Buyer")).toBeTruthy();
    expect(row.getByText("sam@harborpine.com")).toBeTruthy();
    expect(row.getByText("555-0100")).toBeTruthy();
    expect(row.getByText("Customer")).toBeTruthy();
    expect(row.getByText("Oct 30, 2026")).toBeTruthy();
  });

  it("says None for a contact with no organization", async () => {
    show(ROWS);
    const row = within((await screen.findByRole("link", { name: "Ada Lin" })).closest("tr")!);
    expect(row.getByText("None")).toBeTruthy();
  });

  it("sorts by status in order from lead to customer", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Sam Carter" });
    await user().click(screen.getByRole("button", { name: "Status" }));
    expect(names()).toEqual(["Ada Lin", "Bo Diaz", "Cy Ng", "Sam Carter"]);
    for (const header of ["Organization", "Job title", "Email", "Phone", "Last activity"]) {
      await user().click(screen.getByRole("button", { name: header }));
    }
    expect(names()[0]).toBe("Sam Carter");
  });

  it("finds contacts by any of their details", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Sam Carter" });
    await user().type(screen.getByRole("searchbox", { name: "Search contacts" }), "harbor");
    expect(names()).toEqual(["Sam Carter"]);
  });

  it("counts the contacts at each status", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Sam Carter" });
    expect(filter(/^All/).textContent).toBe("All4");
    expect(filter(/^Lead/).textContent).toBe("Lead2");
    expect(filter(/^Qualified/).textContent).toBe("Qualified1");
    expect(filter(/^Customer/).textContent).toBe("Customer1");
  });

  it("filters by status, and back to all", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Sam Carter" });
    await user().click(filter(/^Lead/));
    expect(filter(/^Lead/).getAttribute("aria-pressed")).toBe("true");
    expect(names()).toEqual(["Ada Lin", "Bo Diaz"]);
    await user().click(filter(/^All/));
    expect(names()).toHaveLength(4);
  });

  it("starts filtered when the address names a status", async () => {
    show(ROWS, "/contacts?status=qualified");
    await screen.findByRole("link", { name: "Cy Ng" });
    expect(names()).toEqual(["Cy Ng"]);
  });

  it("ignores a status it doesn't know", async () => {
    show(ROWS, "/contacts?status=vip");
    await screen.findByRole("link", { name: "Cy Ng" });
    expect(names()).toHaveLength(4);
    expect(filter(/^All/).getAttribute("aria-pressed")).toBe("true");
  });

  it("offers to clear a filter that matches nobody", async () => {
    show(
      ROWS.filter((row) => row.status !== "customer"),
      "/contacts?status=customer",
    );
    expect(await screen.findByText("No contacts match.")).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Clear search" }));
    expect(names()).toHaveLength(3);
  });

  it("invites adding the first contact when there are none", async () => {
    show([]);
    expect(await screen.findByText("No contacts yet. Add the first one.")).toBeTruthy();
  });

  it("opens the add and edit forms", async () => {
    show(ROWS);
    await screen.findByRole("link", { name: "Sam Carter" });
    await user().click(screen.getAllByRole("button", { name: "Add contact" })[0]);
    expect(await screen.findByRole("dialog", { name: "Add contact" })).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    await user().click(screen.getByRole("button", { name: "Edit Sam Carter" }));
    expect(await screen.findByRole("dialog", { name: "Edit contact" })).toBeTruthy();
  });

  it("asks before deleting a contact", async () => {
    mockApi({ "GET /contacts": ROWS, "GET /contacts/11/delete-impact": { deals: 1, activities: 2 } });
    renderApp(<Contacts />, { path: "/contacts", route: "/contacts" });
    await user().click(await screen.findByRole("button", { name: "Delete Sam Carter" }));
    expect(await screen.findByRole("alertdialog", { name: "Delete Sam Carter?" })).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("offers Try again when the list can't be read", async () => {
    let fail = true;
    show(() => (fail ? { status: 500, body: { detail: "Broken" } } : { body: ROWS }));
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Sam Carter" })).toBeTruthy();
  });
});

describe("the contacts page on other screens", () => {
  it("lists each contact by name, organization and status in the compact layout", async () => {
    setScreen({ layout: "compact" });
    show(ROWS);
    const item = await screen.findByRole("link", { name: /Sam Carter/ });
    expect(item.textContent).toBe("Sam CarterCustomerHarbor & Pine");
    expect(screen.getByRole("group", { name: "Filter by status" }).className).toContain("flex-wrap");
  });

  it("leaves Job title, Phone and Last activity out of the medium layout (T11)", async () => {
    show(ROWS);
    await screen.findByRole("table");
    const wideOnly = screen
      .getAllByRole("columnheader")
      .filter((heading) => heading.className.includes("max-lg:hidden"))
      .map((heading) => heading.textContent);
    expect(wideOnly).toEqual(["Job title", "Phone", "Last activity"]);
  });
});
