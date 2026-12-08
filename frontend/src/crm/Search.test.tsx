import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderApp, setScreen, user } from "../test-utils";
import { Highlighted, PAUSE_MS, Search, type SearchReply } from "./Search";

const NOTHING: SearchReply = { organizations: [], contacts: [], deals: [] };

const HARBOR: SearchReply = {
  organizations: [{ id: 1, name: "Harbor & Pine" }],
  contacts: [{ id: 7, name: "Lee Harbor", organization_name: "Northwind" }],
  deals: [{ id: 3, name: "Harbor renewal", organization_name: "Harbor & Pine" }],
};

function renderSearch() {
  return renderApp(<Search />, { path: "/" });
}

function box() {
  return screen.getByRole("combobox", { name: "Search" });
}

async function typeInBox(text: string) {
  const person = user();
  await person.type(box(), text);
  return person;
}

const searchCalls = (calls: { path: string }[]) => calls.filter((call) => call.path.startsWith("/search"));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Search", () => {
  it("starts closed, with nothing typed", () => {
    const calls = mockApi({});
    renderSearch();

    expect(box().getAttribute("aria-expanded")).toBe("false");
    expect(box().hasAttribute("aria-controls")).toBe(false);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(searchCalls(calls)).toEqual([]);
  });

  it("says it's expanded only while the results show", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR });
    renderSearch();

    const person = await typeInBox("harbor");
    const list = await screen.findByRole("listbox");
    expect(box().getAttribute("aria-expanded")).toBe("true");
    expect(box().getAttribute("aria-controls")).toBe(list.id);

    await person.keyboard("{Escape}");
    expect(box().getAttribute("aria-expanded")).toBe("false");
    expect(box().hasAttribute("aria-controls")).toBe(false);
  });

  it("asks once typing pauses, for the whole text", async () => {
    // A fake clock, so the time between keystrokes is exact however busy the machine is.
    vi.useFakeTimers();
    try {
      const calls = mockApi({ "GET /search?q=harb": NOTHING });
      renderSearch();

      // One change per keystroke, each just short of the pause. user-event's typing waits on the clock, which is fake here.
      for (const typed of ["h", "ha", "har", "harb"]) {
        fireEvent.change(box(), { target: { value: typed } });
        await vi.advanceTimersByTimeAsync(PAUSE_MS - 1);
      }
      await vi.advanceTimersByTimeAsync(1);

      // Any request for the shorter text would come first, so this is only ever true if none was made.
      await vi.waitFor(() => expect(searchCalls(calls).map((call) => call.path)).toEqual(["/search?q=harb"]));
    } finally {
      vi.useRealTimers();
    }
    expect(await screen.findByText('No matches for "harb"')).toBeTruthy();
  });

  it("shows each group with its heading, and the organization beside contacts and deals", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR });
    renderSearch();

    await typeInBox("harbor");

    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Harbor & Pine",
      "Lee HarborNorthwind",
      "Harbor renewalHarbor & Pine",
    ]);
    for (const heading of ["Organizations", "Contacts", "Deals"]) {
      expect(screen.getByText(heading)).toBeTruthy();
    }
  });

  it("leaves out a group with no matches", async () => {
    mockApi({ "GET /search?q=pine": { ...NOTHING, organizations: [{ id: 1, name: "Harbor & Pine" }] } });
    renderSearch();

    await typeInBox("pine");

    expect(await screen.findByText("Organizations")).toBeTruthy();
    expect(screen.queryByText("Contacts")).toBeNull();
    expect(screen.queryByText("Deals")).toBeNull();
  });

  it("opens the chosen record", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR });
    renderSearch();

    const person = await typeInBox("harbor");
    await person.click(await screen.findByRole("option", { name: /Lee Harbor/ }));

    expect(screen.getByTestId("elsewhere").textContent).toBe("/contacts/7");
  });

  it("clears the box and closes the results after choosing", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR });
    renderApp(<Search />);

    const person = await typeInBox("harbor");
    await person.click(await screen.findByRole("option", { name: /Harbor renewal/ }));

    expect((box() as HTMLInputElement).value).toBe("");
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("moves through the results with the arrow keys and opens one with Enter", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR });
    renderSearch();

    const person = await typeInBox("harbor");
    await screen.findAllByRole("option");
    await person.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(screen.getByTestId("elsewhere").textContent).toBe("/deals/3");
  });

  it("highlights the first result of each new reply, so Enter never opens an older choice", async () => {
    mockApi({
      "GET /search?q=harbor": HARBOR,
      "GET /search?q=ar": { ...HARBOR, organizations: [{ id: 4, name: "Arbor Labs" }, ...HARBOR.organizations] },
    });
    renderSearch();

    const person = await typeInBox("harbor");
    await screen.findAllByRole("option");
    await person.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: /Lee Harbor/ }).getAttribute("aria-selected")).toBe("true");

    await person.clear(box());
    await person.type(box(), "ar");
    const first = await screen.findByRole("option", { name: "Arbor Labs" });
    await waitFor(() => expect(first.getAttribute("aria-selected")).toBe("true"));
    await person.keyboard("{Enter}");

    expect(screen.getByTestId("elsewhere").textContent).toBe("/organizations/4");
  });

  it("closes the results with Escape, and typing opens them again", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR, "GET /search?q=harbo": HARBOR });
    renderSearch();

    const person = await typeInBox("harbor");
    await screen.findAllByRole("option");
    await person.keyboard("{Escape}");

    expect(screen.queryByRole("option")).toBeNull();
    expect((box() as HTMLInputElement).value).toBe("harbor");

    await person.keyboard("{Backspace}");
    expect(await screen.findAllByRole("option")).toHaveLength(3);
  });

  it("says when the search fails, and typing again tries again", async () => {
    mockApi({
      "GET /search?q=harbor": () => ({ status: 500, body: { detail: "Something went wrong." } }),
      "GET /search?q=harbo": HARBOR,
    });
    renderSearch();

    const person = await typeInBox("harbor");
    expect(await screen.findByText("Couldn't search. Try typing again.")).toBeTruthy();

    await person.keyboard("{Backspace}");
    expect(await screen.findAllByRole("option")).toHaveLength(3);
    expect(screen.queryByText("Couldn't search. Try typing again.")).toBeNull();
  });

  it("never shows a late reply for older text", async () => {
    let answerOlder: (reply: Response) => void = () => {};
    vi.stubGlobal("fetch", (url: string) => {
      const json = (body: SearchReply) =>
        new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
      if (url.endsWith("q=h")) return new Promise<Response>((resolve) => (answerOlder = resolve));
      return Promise.resolve(json(HARBOR));
    });
    renderSearch();

    const person = await typeInBox("h");
    await new Promise((resolve) => setTimeout(resolve, 200));
    await person.type(box(), "arbor");
    expect(await screen.findAllByRole("option")).toHaveLength(3);

    answerOlder(
      new Response(JSON.stringify({ ...NOTHING, organizations: [{ id: 9, name: "Hollow Oak" }] }), {
        headers: { "content-type": "application/json" },
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(screen.queryByText("Hollow Oak")).toBeNull();
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });

  it("asks nothing for spaces alone", async () => {
    const calls = mockApi({});
    renderSearch();

    await typeInBox("   ");
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(searchCalls(calls)).toEqual([]);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });
});

describe("Search in the compact layout", () => {
  /** The box and its results, placed by CSS: hidden, or over the whole screen. */
  function panel() {
    return box().closest<HTMLElement>("[cmdk-root]")!;
  }

  function openPanel() {
    setScreen({ layout: "compact" });
    return user().click(screen.getByRole("button", { name: "Search" }));
  }

  it("is a button that opens the box over the whole screen, ready to type", async () => {
    mockApi({});
    renderSearch();
    expect(panel().className).toContain("max-md:hidden");
    await openPanel();
    expect(panel().className).toContain("max-md:fixed max-md:inset-0");
    expect(document.activeElement).toBe(box());
  });

  it("closes with Close, through the page's history so back does the same", async () => {
    mockApi({});
    renderSearch();
    await openPanel();
    await user().click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(panel().className).toContain("max-md:hidden"));
  });

  it("closes with Escape once no results show", async () => {
    mockApi({});
    renderSearch();
    await openPanel();
    await user().keyboard("{Escape}");
    await waitFor(() => expect(panel().className).toContain("max-md:hidden"));
  });

  it("opens the chosen record from the panel", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR });
    renderSearch();
    await openPanel();
    await user().type(box(), "harbor");
    await user().click(await screen.findByRole("option", { name: /Harbor renewal/ }));
    expect(screen.getByTestId("elsewhere").textContent).toBe("/deals/3");
  });

  it("keeps what's typed when the device turns to a wider layout", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR });
    renderSearch();
    await openPanel();
    await user().type(box(), "harbor");
    const typedInto = box();
    setScreen({ layout: "medium" });
    expect(box()).toBe(typedInto);
    expect((box() as HTMLInputElement).value).toBe("harbor");
  });

  it("leaves the page's history alone when Escape is pressed after the window widened", async () => {
    mockApi({});
    renderSearch();
    await openPanel();
    setScreen({ layout: "wide" });
    box().focus();
    await user().keyboard("{Escape}");
    // Narrowed again, the panel is still open: Escape didn't go back through its history entry.
    setScreen({ layout: "compact" });
    await waitFor(() => expect(panel().className).toContain("max-md:fixed max-md:inset-0"));
  });

  it("makes each result 44px tall on a touch screen", async () => {
    mockApi({ "GET /search?q=harbor": HARBOR });
    renderSearch();
    await typeInBox("harbor");
    for (const option of await screen.findAllByRole("option")) expect(option.className).toContain("touch:min-h-11");
  });
});

describe("Highlighted", () => {
  it("puts the matching part of the name in bold, whatever its case", () => {
    render(<Highlighted name="Harbor & Pine" text="PINE" />);

    expect(within(document.body).getByText("Pine").tagName).toBe("STRONG");
  });

  it("shows the name plainly when the text isn't in it", () => {
    const { container } = render(<Highlighted name="Northwind" text="harbor" />);

    expect(container.querySelector("strong")).toBeNull();
    expect(container.textContent).toBe("Northwind");
  });
});
