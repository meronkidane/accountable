import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route, Routes } from "react-router";

import { mockApi, renderApp, user } from "../test-utils";
import { MissingRecord } from "./MissingRecord";
import { PageHeader } from "./PageHeader";
import { Shell } from "./Shell";

function Page({ title }: { title: string }) {
  return <PageHeader title={title} />;
}

function show(route: string) {
  mockApi({});
  renderApp(
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Page title="Dashboard" />} />
        <Route path="/contacts" element={<Page title="Contacts" />} />
        <Route path="/contacts/:id" element={<Page title="Sam Carter" />} />
      </Route>
    </Routes>,
    { route },
  );
}

function sections() {
  return within(screen.getByRole("navigation", { name: "Sections" }));
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the shell around every page", () => {
  it("links to every section", () => {
    show("/");
    const links = sections().getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Dashboard", "/"],
      ["Organizations", "/organizations"],
      ["Contacts", "/contacts"],
      ["Deals", "/deals"],
      ["Pipeline", "/pipeline"],
    ]);
  });

  it("marks the section you're in, including on its records", () => {
    show("/contacts/11");
    expect(sections().getByRole("link", { name: "Contacts" }).getAttribute("aria-current")).toBe("page");
    expect(sections().getByRole("link", { name: "Dashboard" }).getAttribute("aria-current")).toBeNull();
  });

  it("shows the page inside it, and moves between sections", async () => {
    show("/");
    expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
    await user().click(sections().getByRole("link", { name: "Contacts" }));
    expect(screen.getByRole("heading", { level: 1, name: "Contacts" })).toBeTruthy();
    expect(sections().getByRole("link", { name: "Contacts" }).getAttribute("aria-current")).toBe("page");
  });

  it("shows today's date", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 7, 9, 30));
    show("/");
    expect(screen.getByText("Mar 7, 2026")).toBeTruthy();
  });

  it("has the light and dark mode toggle in the top bar, after today's date", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 7, 9, 30));
    show("/");
    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    const date = screen.getByText("Mar 7, 2026");
    expect(toggle.closest("header")).toBe(date.closest("header"));
    expect(date.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("a page header", () => {
  it("names the page and the browser tab", () => {
    renderApp(<PageHeader title="Deals" />);
    expect(screen.getByRole("heading", { level: 1, name: "Deals" })).toBeTruthy();
    expect(document.title).toBe("Deals | Accountable");
  });

  it("holds whatever goes beside the title", () => {
    renderApp(
      <PageHeader title="Deals" baseline>
        <button type="button">Add deal</button>
      </PageHeader>,
    );
    expect(screen.getByRole("button", { name: "Add deal" })).toBeTruthy();
  });
});

describe("a missing record", () => {
  it("says it no longer exists and links back to its section", () => {
    renderApp(<MissingRecord word="deal" to="/deals" section="Deals" />);
    expect(screen.getByRole("heading", { level: 1, name: "This deal no longer exists" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Deals" }).getAttribute("href")).toBe("/deals");
  });
});
