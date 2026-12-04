import { act, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App, queryClient } from "./App";
import type { ContactRow, Dashboard } from "./crm/queries";
import { META, mockApi, user } from "./test-utils";

const FIGURES: Dashboard = {
  today: "2999-11-15",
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
  months: [{ month: "2999-11", label: "Nov", revenue: 0, deals: 0 }],
  band: [],
  funnel: [{ stage: "new", value: 0, carried: null }],
  follow_ups: { overdue: 0, upcoming: 0, items: [] },
  recent: [],
};

const SAM: ContactRow = {
  id: 11,
  name: "Sam Carter",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  last_activity: null,
};

/** The app keeps its own router on the browser's address, so tests move it the way back and forward do. */
function visit(path: string) {
  window.history.pushState({}, "", path);
  act(() => {
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
}

function showApp(path: string) {
  // The app shares one cache across renders, so each test starts it empty.
  queryClient.clear();
  const calls = mockApi({ "GET /meta": META, "GET /dashboard": FIGURES, "GET /contacts": [SAM] });
  visit(path);
  render(<App />);
  return calls;
}

describe("the app", () => {
  it("opens on the dashboard, and reads the settings forms need straight away", async () => {
    const calls = showApp("/");
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
    expect(calls.some((call) => call.path === "/meta")).toBe(true);
  });

  it("moves between sections from the navigation", async () => {
    showApp("/");
    const sections = within(screen.getByRole("navigation", { name: "Sections" }));
    await user().click(sections.getByRole("link", { name: "Contacts" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeTruthy();
    expect(await screen.findByRole("link", { name: "Sam Carter" })).toBeTruthy();
  });

  it("says a page doesn't exist for an address it doesn't know", async () => {
    showApp("/nowhere");
    expect(await screen.findByRole("heading", { name: "This page no longer exists" })).toBeTruthy();
    await user().click(screen.getByRole("link", { name: "Back to Dashboard" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
  });
});
