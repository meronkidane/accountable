import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CHANGED_RECORD, META, SAMPLE_RECORD, mockApi, renderApp, user } from "../../test-utils";
import { setScreen } from "../../test-screen";
import type { DealDetail } from "../queries";
import { Deal } from "./Deal";

const SUPPORT: DealDetail = {
  ...CHANGED_RECORD,
  id: 5,
  name: "Annual support",
  organization_id: 1,
  organization_name: "Harbor & Pine",
  main_contact_id: 11,
  main_contact_name: "Sam Carter",
  stage: "proposal",
  value: 36000,
  probability: 33,
  expected_revenue: 11880,
  close_date: "2999-12-18",
  position: 0,
};

const READS = {
  "GET /meta": META,
  "GET /organizations": [{ id: 1, name: "Harbor & Pine" }],
  "GET /contacts": [],
  "GET /deals/5/timeline?limit=50&offset=0": { entries: [], total: 0 },
};

function show(record: unknown, route = "/deals/5", extra: Record<string, unknown> = {}) {
  const calls = mockApi({ ...READS, "GET /deals/5": record, ...extra });
  renderApp(<Deal />, { path: "/deals/:id", route });
  return calls;
}

function details() {
  return within(screen.getByRole("region", { name: "Details" }));
}

function detail(label: string) {
  return details().getByText(label).nextElementSibling!.textContent;
}

describe("a deal's page", () => {
  it("shows its name, stage and figures", async () => {
    show(SUPPORT);
    expect(await screen.findByRole("heading", { level: 1, name: "Annual support" })).toBeTruthy();
    expect(screen.getByText("Proposal")).toBeTruthy();
    expect(detail("Value")).toBe("$36,000");
    expect(detail("Probability")).toBe("33%");
    expect(detail("Expected revenue")).toBe("$11,880");
    expect(detail("Close date")).toBe("Dec 18, 2999");
  });

  it("links its organization and main contact", async () => {
    show(SUPPORT);
    await screen.findByRole("heading", { level: 1, name: "Annual support" });
    expect(details().getByRole("link", { name: "Harbor & Pine" }).getAttribute("href")).toBe("/organizations/1");
    expect(details().getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/11");
  });

  it("says None when it has no organization or contact", async () => {
    show({
      ...SUPPORT,
      organization_id: null,
      organization_name: null,
      main_contact_id: null,
      main_contact_name: null,
    });
    await screen.findByRole("heading", { level: 1, name: "Annual support" });
    expect(detail("Organization")).toBe("None");
    expect(detail("Main contact")).toBe("None");
  });

  it("marks an open deal past its close date as late", async () => {
    show({ ...SUPPORT, close_date: "2020-01-15" });
    await screen.findByRole("heading", { level: 1, name: "Annual support" });
    expect(screen.getByText("Late")).toBeTruthy();
  });

  it("leaves out expected revenue and lateness once closed", async () => {
    show({ ...SUPPORT, stage: "won", probability: 100, close_date: "2020-01-15" });
    await screen.findByRole("heading", { level: 1, name: "Annual support" });
    expect(details().queryByText("Expected revenue")).toBeNull();
    expect(screen.queryByText("Late")).toBeNull();
  });

  it("shows its timeline", async () => {
    show(SUPPORT);
    expect(await screen.findByText("Nothing logged yet.")).toBeTruthy();
  });

  it("opens the edit form filled in", async () => {
    show(SUPPORT);
    await user().click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    expect((within(dialog).getByLabelText(/Name/) as HTMLInputElement).value).toBe("Annual support");
  });

  it("goes back to the list once deleted", async () => {
    show(SUPPORT, "/deals/5", {
      "GET /deals/5/delete-impact": { activities: 0, stage_changes: 0, won: false, value: 36000 },
      "DELETE /deals/5": () => ({ status: 204, body: null }),
    });
    await user().click(await screen.findByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("button", { name: "Delete deal" });
    await waitFor(() => expect((confirm as HTMLButtonElement).disabled).toBe(false));
    await user().click(confirm);
    expect((await screen.findByTestId("elsewhere")).textContent).toBe("/deals");
  });

  it("says it no longer exists when the backend can't find it", async () => {
    mockApi(READS);
    renderApp(<Deal />, { path: "/deals/:id", route: "/deals/5" });
    expect(await screen.findByRole("heading", { name: "This deal no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Deals" }).getAttribute("href")).toBe("/deals");
  });

  it("says it no longer exists for an address that can't be one", async () => {
    const calls = show(SUPPORT, "/deals/1.5");
    expect(await screen.findByRole("heading", { name: "This deal no longer exists" })).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it("offers Try again when it can't be read", async () => {
    let fail = true;
    show(() => (fail ? { status: 500, body: { detail: "Broken" } } : { body: SUPPORT }));
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Annual support" })).toBeTruthy();
  });
});

describe("who added and changed it", () => {
  it("shows who added it and who last changed it", async () => {
    show(SUPPORT);
    await screen.findByRole("heading", { level: 1, name: "Annual support" });
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.getByText("Added")).toBeTruthy();
    expect(details.getByText("Dana Reyes, Oct 31, 2026")).toBeTruthy();
    expect(details.getByText("Last changed")).toBeTruthy();
    expect(details.getByText("Sam Carter, Nov 2, 2026")).toBeTruthy();
  });

  it("says sample data, and leaves out Last changed when it hasn't changed", async () => {
    show({ ...SUPPORT, ...SAMPLE_RECORD });
    await screen.findByRole("heading", { level: 1 });
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.getByText("Sample data, Oct 31, 2026")).toBeTruthy();
    expect(details.queryByText("Last changed")).toBeNull();
  });
});

describe("a deal's page on a phone", () => {
  it("puts Edit and Delete in a More menu beside the title in the compact layout (R7)", async () => {
    setScreen({ layout: "compact", touch: true });
    show(SUPPORT);
    await user().click(await screen.findByRole("button", { name: `More for ${SUPPORT.name}` }));
    await user().click(screen.getByRole("menuitem", { name: "Edit" }));
    expect(await screen.findByRole("dialog", { name: "Edit deal" })).toBeTruthy();
  });

  it("floats one Log activity button at the foot of the screen in the compact layout (R8)", async () => {
    setScreen({ layout: "compact", touch: true });
    show(SUPPORT);
    const log = await screen.findByRole("button", { name: "Log activity" });
    expect(screen.getAllByRole("button", { name: "Log activity" })).toHaveLength(1);
    expect(log.className).toContain("max-md:fixed");
  });
});
