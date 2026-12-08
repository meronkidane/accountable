import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App, queryClient } from "./App";
import type { ContactRow, Dashboard } from "./crm/queries";
import { signOut } from "./lib/auth";
import { DANA, META, TEST_AUTH_URL, mockApi, sessionFor, signInForTests, user } from "./test-utils";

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

function showApp(path: string, { signedIn = true } = {}) {
  // The app shares one cache across renders, so each test starts it empty.
  queryClient.clear();
  signInForTests(signedIn ? sessionFor(DANA) : null);
  const calls = mockApi({
    "GET /meta": META,
    "GET /dashboard": FIGURES,
    "GET /contacts": [SAM],
    [`POST ${TEST_AUTH_URL}/token?grant_type=password`]: sessionFor(DANA),
    [`POST ${TEST_AUTH_URL}/logout?scope=local`]: { status: 204, body: null },
  });
  visit(path);
  render(<App />);
  return calls;
}

async function signInOnScreen() {
  await user().type(await screen.findByLabelText("Email"), "dana@example.com");
  await user().type(screen.getByLabelText("Password"), "secret");
  await user().click(screen.getByRole("button", { name: "Sign in" }));
}

describe("the app", () => {
  it("opens on the dashboard, and reads the settings forms need straight away", async () => {
    const calls = showApp("/");
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
    expect(calls.some((call) => call.path === "/meta")).toBe(true);
  });

  it("moves between sections from the navigation", async () => {
    showApp("/");
    const sections = within((await screen.findAllByRole("navigation", { name: "Sections" }))[0]);
    await user().click(sections.getByRole("link", { name: "Contacts" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeTruthy();
    expect(await screen.findByRole("link", { name: "Sam Carter" })).toBeTruthy();
  });

  it("has the search box in the top bar", async () => {
    showApp("/nowhere");
    const header = await screen.findByRole("banner");
    expect(within(header).getByRole("combobox", { name: "Search" })).toBeTruthy();
  });

  it("says a page doesn't exist for an address it doesn't know", async () => {
    showApp("/nowhere");
    expect(await screen.findByRole("heading", { name: "This page no longer exists" })).toBeTruthy();
    await user().click(screen.getByRole("link", { name: "Back to Dashboard" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
  });
});

describe("signed out", () => {
  it.each(["/", "/contacts", "/deals/7", "/nowhere"])(
    "shows the sign-in screen at %s and keeps the address",
    async (path) => {
      const calls = showApp(path, { signedIn: false });
      expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
      expect(screen.queryAllByRole("navigation", { name: "Sections" })).toEqual([]);
      expect(window.location.pathname).toBe(path);
      expect(calls.filter((call) => !call.path.startsWith("http"))).toEqual([]);
    },
  );

  it("opens the address that was asked for after signing in", async () => {
    showApp("/contacts", { signedIn: false });
    await signInOnScreen();
    expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeTruthy();
    expect(window.location.pathname).toBe("/contacts");
  });

  it("forgets everything the app had read when the session ends", async () => {
    showApp("/contacts");
    expect(await screen.findByRole("link", { name: "Sam Carter" })).toBeTruthy();
    expect(queryClient.getQueryCache().getAll().length).toBeGreaterThan(0);

    await act(() => signOut());
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
    await waitFor(() => expect(queryClient.getQueryCache().getAll()).toEqual([]));
  });
});
