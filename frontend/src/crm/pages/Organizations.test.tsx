import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { META, mockApi, renderApp, setScreen, user } from "../../test-utils";
import type { OrganizationRow } from "../queries";
import { Organizations } from "./Organizations";

function organization(id: number, extra: Partial<OrganizationRow> = {}): OrganizationRow {
  return {
    id,
    name: `Organization ${id}`,
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    last_activity: null,
    ...extra,
  };
}

const HARBOR = organization(1, {
  name: "Harbor & Pine",
  website: "https://harborpine.com",
  industry: "Retail",
  contact_count: 3,
  open_deal_count: 2,
  open_value: 48000,
  last_activity: "2026-10-30T15:20:00Z",
});

function show(rows: unknown, route = "/organizations") {
  const calls = mockApi({ "GET /organizations": rows, "GET /meta": META });
  renderApp(<Organizations />, { path: "/organizations", route });
  return calls;
}

function rowFor(name: string) {
  return screen.getByRole("link", { name }).closest("tr")!;
}

describe("the organizations page", () => {
  it("lists each organization with its figures", async () => {
    show([HARBOR]);
    await screen.findByRole("link", { name: "Harbor & Pine" });
    const row = within(rowFor("Harbor & Pine"));
    expect(row.getByText("Retail")).toBeTruthy();
    expect(row.getByText("$48,000")).toBeTruthy();
    expect(row.getByText("Oct 30, 2026")).toBeTruthy();
    expect(row.getByText("3")).toBeTruthy();
    expect(row.getByText("2")).toBeTruthy();
  });

  it("links each name to the organization's own page", async () => {
    show([HARBOR]);
    await user().click(await screen.findByRole("link", { name: "Harbor & Pine" }));
    expect(screen.getByTestId("elsewhere").textContent).toBe("/organizations/1");
  });

  it("shows the website without its scheme, opening in a new tab", async () => {
    show([HARBOR]);
    const website = await screen.findByRole("link", { name: "harborpine.com" });
    expect(website.getAttribute("href")).toBe("https://harborpine.com");
    expect(website.getAttribute("target")).toBe("_blank");
  });

  it("leaves blank cells for what isn't known", async () => {
    show([organization(2, { name: "Quiet Co" })]);
    await screen.findByRole("link", { name: "Quiet Co" });
    const row = within(rowFor("Quiet Co"));
    expect(row.queryAllByRole("link")).toHaveLength(1);
    expect(row.getByText("$0")).toBeTruthy();
  });

  it("invites adding the first organization when there are none", async () => {
    show([]);
    expect(await screen.findByText("No organizations yet. Add the first one.")).toBeTruthy();
  });

  it("opens the add form from the header", async () => {
    show([HARBOR]);
    await screen.findByRole("link", { name: "Harbor & Pine" });
    await user().click(screen.getAllByRole("button", { name: "Add organization" })[0]);
    expect(await screen.findByRole("dialog", { name: "Add organization" })).toBeTruthy();
  });

  it("opens the edit form for a row", async () => {
    show([HARBOR]);
    await user().click(await screen.findByRole("button", { name: "Edit Harbor & Pine" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
    expect((within(dialog).getByLabelText(/Name/) as HTMLInputElement).value).toBe("Harbor & Pine");
  });

  it("asks before deleting a row", async () => {
    mockApi({
      "GET /organizations": [HARBOR],
      "GET /organizations/1/delete-impact": { contacts: 3, deals: 2 },
    });
    renderApp(<Organizations />, { path: "/organizations", route: "/organizations" });
    await user().click(await screen.findByRole("button", { name: "Delete Harbor & Pine" }));
    expect(await screen.findByRole("alertdialog", { name: "Delete Harbor & Pine?" })).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("offers Try again when the list can't be read, and shows it once it can", async () => {
    let fail = true;
    mockApi({
      "GET /organizations": () => (fail ? { status: 500, body: { detail: "Broken" } } : { body: [HARBOR] }),
    });
    renderApp(<Organizations />, { path: "/organizations", route: "/organizations" });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Harbor & Pine" })).toBeTruthy();
  });

  it("sorts by its figures and finds by industry", async () => {
    show([HARBOR, organization(2, { name: "Quiet Co", industry: "Software", open_value: 90000 })]);
    await screen.findByRole("link", { name: "Quiet Co" });
    await user().click(screen.getByRole("button", { name: "Open value" }));
    expect(screen.getAllByRole("row")[1].textContent).toContain("Harbor & Pine");
    for (const header of ["Industry", "Website", "Contacts", "Open deals", "Last activity"]) {
      await user().click(screen.getByRole("button", { name: header }));
    }
    await user().type(screen.getByRole("searchbox", { name: "Search organizations" }), "soft");
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Quiet Co" })).toBeTruthy();
  });

  it("pages through a long list", async () => {
    const many = Array.from({ length: 60 }, (_, index) =>
      organization(index + 1, { name: `Org ${String(index + 1).padStart(2, "0")}` }),
    );
    show(many);
    expect(await screen.findByText("1-50 of 60")).toBeTruthy();
    await user().click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("51-60 of 60")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Org 60" })).toBeTruthy();
  });
});

describe("the organizations page on other screens", () => {
  it("lists each organization by name and industry in the compact layout", async () => {
    setScreen({ layout: "compact" });
    show([HARBOR]);
    const item = await screen.findByRole("link", { name: /Harbor & Pine/ });
    expect(item.textContent).toBe("Harbor & PineRetail");
    expect(item.getAttribute("href")).toBe("/organizations/1");
    expect(screen.getByRole("button", { name: "More for Harbor & Pine" })).toBeTruthy();
  });

  it("leaves Website, Contacts and Last activity out of the medium layout (T11)", async () => {
    show([HARBOR]);
    await screen.findByRole("table");
    const wideOnly = screen
      .getAllByRole("columnheader")
      .filter((heading) => heading.className.includes("max-lg:hidden"))
      .map((heading) => heading.textContent);
    expect(wideOnly).toEqual(["Website", "Contacts", "Last activity"]);
  });
});
