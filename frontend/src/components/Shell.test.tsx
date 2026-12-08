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
      <Route element={<Shell search={<input aria-label="Search" />} />}>
        <Route path="/" element={<Page title="Dashboard" />} />
        <Route path="/contacts" element={<Page title="Contacts" />} />
        <Route path="/contacts/:id" element={<Page title="Sam Carter" />} />
        <Route path="*" element={<MissingRecord word="page" to="/" section="Dashboard" />} />
      </Route>
    </Routes>,
    { route },
  );
}

/** The top bar's sections, shown from the medium layout, or the bottom bar's, in the compact one. */
function sections(bar: "top" | "bottom" = "top") {
  const [top, bottom] = screen.getAllByRole("navigation", { name: "Sections" });
  return within(bar === "top" ? top : bottom);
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

  it("has the same sections in the bottom bar, each named for screen readers", () => {
    show("/contacts/11");
    const links = sections("bottom").getAllByRole("link");
    expect(links.map((link) => [link.getAttribute("aria-label"), link.getAttribute("href")])).toEqual([
      ["Dashboard", "/"],
      ["Organizations", "/organizations"],
      ["Contacts", "/contacts"],
      ["Deals", "/deals"],
      ["Pipeline", "/pipeline"],
    ]);
    expect(sections("bottom").getByRole("link", { name: "Contacts" }).getAttribute("aria-current")).toBe("page");
  });

  it("shortens only Organizations, to Orgs, for the smallest phones", () => {
    show("/");
    const link = sections("bottom").getByRole("link", { name: "Organizations" });
    expect(within(link).getByText("Orgs").className).toContain("narrow-phone:inline");
    expect(within(link).getByText("Organizations").className).toContain("narrow-phone:hidden");
    expect(sections("bottom").queryAllByText(/^(Dash|Cont|Pipe)$/)).toEqual([]);
  });

  it("names every section's icon in the top bar, showing only the current one's name below 1280px", () => {
    show("/contacts");
    expect(sections().getByText("Contacts").className).toBe("");
    expect(sections().getByText("Deals").className).toBe("max-xl:sr-only");
  });

  it("shows today's date", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 7, 9, 30));
    show("/");
    expect(screen.getByText("Mar 7, 2026")).toBeTruthy();
  });

  it.each(["/", "/contacts/11", "/nowhere"])(
    "has the search box in the top bar at %s, between the sections and the date",
    (route) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 2, 7, 9, 30));
      show(route);
      const search = screen.getByRole("textbox", { name: "Search" });
      const date = screen.getByText("Mar 7, 2026");
      expect(search.closest("header")).toBe(date.closest("header"));
      expect(screen.getAllByRole("navigation", { name: "Sections" })[0].compareDocumentPosition(search)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(search.compareDocumentPosition(date) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    },
  );

  it.each(["/", "/nowhere"])("has the account menu at the far right of the top bar at %s", async (route) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 7, 9, 30));
    show(route);
    const menu = await screen.findByRole("button", { name: "Account menu" });
    const date = screen.getByText("Mar 7, 2026");
    expect(menu.textContent).toBe("DR");
    expect(menu.closest("header")).toBe(date.closest("header"));
    expect(date.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
