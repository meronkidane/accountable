import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Toaster } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { META, mockApi, renderApp, setScreen, user } from "../../test-utils";
import { STAGES, type Move } from "../deals";
import { useDeals, useMoveDeal, type Deal, type MoveResult, type Stage } from "../queries";
import { Board, PICK_UP } from "./Board";

const TODAY = "2026-11-12";

function deal(id: number, stage: Stage, position: number, extra: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 10 + id,
    organization_name: `Org ${id}`,
    main_contact_id: 20 + id,
    main_contact_name: `Contact ${id}`,
    stage,
    value: 10000,
    probability: 20,
    expected_revenue: 2000,
    close_date: "2026-12-31",
    position,
    ...extra,
  };
}

const DEALS: Deal[] = [
  deal(1, "new", 0, { name: "Harbor refit", value: 25000, probability: 5, expected_revenue: 1250 }),
  deal(2, "new", 1, { name: "Dock lights", value: 12500, probability: 5, expected_revenue: 625 }),
  deal(3, "new", 2, { name: "Sail loft", value: 8000, probability: 5, expected_revenue: 400 }),
  deal(4, "qualified", 0, { name: "Ferry deck", value: 40000, close_date: "2026-11-01" }),
  deal(5, "won", 0, { name: "Pier survey", value: 60000, probability: 100, close_date: "2026-10-01" }),
  deal(6, "lost", 0, {
    name: "Buoy order",
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    probability: 0,
    close_date: "2026-09-01",
  }),
];

/*
 * jsdom has no layout, so this lays the board out the way a browser would: six
 * columns side by side, each with its cards stacked from the top.
 */
const COLUMN_WIDTH = 200;
const LIST_TOP = 150;
const CARD_HEIGHT = 100;
const CARD_GAP = 8;

function rect(left: number, top: number, width: number, height: number): DOMRect {
  const box = { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height };
  return { ...box, toJSON: () => box };
}

function cardOffset(card: HTMLElement): number {
  const cards = Array.from(card.parentElement!.querySelectorAll(":scope > [data-deal-id]"));
  return CARD_GAP + cards.indexOf(card) * (CARD_HEIGHT + CARD_GAP);
}

/** The lifted card sits in a box that dnd-kit places over the card it was picked up from. */
function liftedCardPlace(element: HTMLElement): HTMLElement | null {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (node.style.position === "fixed") return node;
  }
  return null;
}

function layOut(element: HTMLElement): DOMRect {
  const overlay = liftedCardPlace(element);
  if (overlay) {
    const { left, top, width, height } = overlay.style;
    return rect(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height));
  }
  const column = element.closest<HTMLElement>("section[data-testid^='column-']");
  if (!column) return rect(0, 0, 0, 0);
  const left = STAGES.indexOf(column.dataset.testid!.replace("column-", "") as Stage) * COLUMN_WIDTH;
  if (element.dataset.dealId) return rect(left, LIST_TOP + cardOffset(element), COLUMN_WIDTH - 10, CARD_HEIGHT);
  return rect(left, LIST_TOP, COLUMN_WIDTH - 10, 1000);
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return layOut(this);
  });
  vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.dealId ? cardOffset(this) : 0;
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.dealId ? CARD_HEIGHT : 0;
  });
});

function showBoard(deals = DEALS) {
  const onMove = vi.fn<(move: Move) => void>();
  const onAdd = vi.fn<(stage: Stage) => void>();
  renderApp(<Board deals={deals} today={TODAY} onMove={onMove} onAdd={onAdd} />);
  return { onMove, onAdd };
}

function column(name: string) {
  return within(screen.getByRole("region", { name }));
}

function card(name: string) {
  return screen.getByRole("link", { name: new RegExp(name) });
}

function cardNames(name: string) {
  return column(name)
    .queryAllByRole("link")
    .map((link) => link.getAttribute("data-deal"));
}

/** dnd-kit listens for the next key a tick after each one, as a browser would give it. */
async function press(...keys: string[]) {
  const person = user();
  for (const key of keys) {
    await person.keyboard(key);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  }
}

async function pickUp(name: string) {
  (await screen.findByRole("link", { name: new RegExp(name) })).focus();
  await press("[Space]");
}

describe("the columns", () => {
  it("shows every stage in order", () => {
    showBoard();
    expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual([
      "New",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
      "Lost",
    ]);
  });

  it("totals each column's deals, value and expected revenue", () => {
    showBoard();
    const newDeals = screen.getByTestId("column-new");
    expect(within(newDeals).getByTestId("column-count").textContent).toBe("3");
    expect(within(newDeals).getByTestId("column-value").textContent).toBe("$45,500");
    expect(within(newDeals).getByTestId("column-expected").textContent).toBe("Expected $2,275");
  });

  it("shows no expected revenue for closed stages", () => {
    showBoard();
    expect(within(screen.getByTestId("column-won")).queryByTestId("column-expected")).toBeNull();
    expect(within(screen.getByTestId("column-lost")).queryByTestId("column-expected")).toBeNull();
  });

  it("shows an empty column with zero totals", () => {
    showBoard();
    const proposal = screen.getByTestId("column-proposal");
    expect(within(proposal).getByTestId("column-count").textContent).toBe("0");
    expect(within(proposal).getByTestId("column-value").textContent).toBe("$0");
    expect(column("Proposal").queryAllByRole("link")).toHaveLength(0);
  });

  it("lists each column's cards in order", () => {
    showBoard([...DEALS].reverse());
    expect(cardNames("New")).toEqual(["Harbor refit", "Dock lights", "Sail loft"]);
  });

  it("asks to add a deal to the column's stage", async () => {
    const { onAdd } = showBoard();
    await user().click(screen.getByRole("button", { name: "Add deal to Negotiation" }));
    expect(onAdd).toHaveBeenCalledWith("negotiation");
  });
});

describe("a card", () => {
  it("shows the deal's value, name, organization, contact, probability and close date", () => {
    showBoard();
    const harbor = card("Harbor refit");
    expect(harbor.getAttribute("href")).toBe("/deals/1");
    for (const text of ["$25,000", "Harbor refit", "Org 1", "Contact 1", "5%", "Dec 31, 2026"]) {
      expect(within(harbor).getByText(text)).toBeTruthy();
    }
  });

  it("says None when there's no organization or contact", () => {
    showBoard();
    const buoy = card("Buoy order");
    expect(within(buoy).getAllByText("None")).toHaveLength(2);
  });

  it("marks an open deal past its close date as late", () => {
    showBoard();
    expect(within(card("Ferry deck")).getByText("Late")).toBeTruthy();
    expect(within(card("Harbor refit")).queryByText("Late")).toBeNull();
  });

  it("doesn't mark a closed deal as late", () => {
    showBoard();
    expect(within(card("Pier survey")).queryByText("Late")).toBeNull();
    expect(within(card("Buoy order")).queryByText("Late")).toBeNull();
  });

  it("tells keyboard users how to move it", () => {
    showBoard();
    const instructions = document.getElementById(card("Harbor refit").getAttribute("aria-describedby")!);
    expect(instructions?.textContent).toContain("Press Space to pick up a deal");
  });
});

describe("moving a card with the keyboard", () => {
  it("moves it to the next stage", async () => {
    const { onMove } = showBoard();
    await pickUp("Dock lights");
    await press("{ArrowRight}", "[Space]");
    expect(onMove).toHaveBeenCalledWith({ dealId: 2, stage: "qualified", beforeDealId: null });
  });

  it("moves it to the stage before", async () => {
    const { onMove } = showBoard();
    await pickUp("Ferry deck");
    await press("{ArrowLeft}", "[Space]");
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove.mock.calls[0][0]).toMatchObject({ dealId: 4, stage: "new" });
  });

  it("moves it down a place in its column", async () => {
    const { onMove } = showBoard();
    await pickUp("Harbor refit");
    await press("{ArrowDown}", "[Space]");
    expect(onMove).toHaveBeenCalledWith({ dealId: 1, stage: "new", beforeDealId: 3 });
  });

  it("moves it to the top of its column", async () => {
    const { onMove } = showBoard();
    await pickUp("Sail loft");
    await press("{ArrowUp}", "{ArrowUp}", "{ArrowUp}", "[Space]");
    expect(onMove).toHaveBeenCalledWith({ dealId: 3, stage: "new", beforeDealId: 1 });
  });

  it("shows the card lifted while it moves", async () => {
    showBoard();
    await pickUp("Dock lights");
    expect(screen.getAllByText("Dock lights")).toHaveLength(2);
    await press("{Escape}");
    await waitFor(() => expect(screen.getAllByText("Dock lights")).toHaveLength(1));
  });

  it("does nothing when put down where it started", async () => {
    const { onMove } = showBoard();
    await pickUp("Dock lights");
    await press("[Space]");
    expect(onMove).not.toHaveBeenCalled();
  });

  it("does nothing when the move is cancelled", async () => {
    const { onMove } = showBoard();
    await pickUp("Dock lights");
    await press("{ArrowRight}", "{Escape}");
    expect(onMove).not.toHaveBeenCalled();
  });

  it("leaves Enter free to open the deal", async () => {
    const { onMove } = showBoard();
    card("Dock lights").focus();
    await press("{Enter}");
    expect(screen.getAllByText("Dock lights")).toHaveLength(1);
    expect(onMove).not.toHaveBeenCalled();
  });
});

/** The board as the Pipeline uses it, sending each move to the server. */
function PipelineBoard() {
  const deals = useDeals();
  const move = useMoveDeal();
  return (
    <>
      {deals.data && <Board deals={deals.data} today={TODAY} onMove={move.mutate} onAdd={() => undefined} />}
      <Toaster />
    </>
  );
}

function moved(id: number, stage: Stage, extra: Partial<Deal> = {}): Deal {
  return { ...DEALS.find((item) => item.id === id)!, stage, position: 0, ...extra };
}

describe("sending a move", () => {
  it("asks the server to move the deal and keeps it where it was dropped", async () => {
    let onServer = DEALS;
    const calls = mockApi({
      "GET /meta": META,
      "GET /deals": () => ({ body: onServer }),
      "POST /deals/2/move": () => {
        const deal = moved(2, "qualified", { position: 1 });
        onServer = DEALS.map((item) => (item.id === deal.id ? deal : item));
        return { body: { deal, changes: { close_date: null, new_customer: null } } satisfies MoveResult };
      },
    });
    renderApp(<PipelineBoard />);

    await pickUp("Dock lights");
    await press("{ArrowRight}", "[Space]");

    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "POST",
        path: "/deals/2/move",
        body: { stage: "qualified", before_deal_id: null },
      }),
    );
    await waitFor(() => expect(calls.filter((call) => call.path === "/deals")).toHaveLength(2));
    expect(cardNames("Qualified")).toEqual(["Ferry deck", "Dock lights"]);
    expect(cardNames("New")).toEqual(["Harbor refit", "Sail loft"]);
  });

  it("says what else changed when a deal is won", async () => {
    const result: MoveResult = {
      deal: moved(4, "won", { probability: 100, close_date: TODAY }),
      changes: { close_date: TODAY, new_customer: "Org 4" },
    };
    mockApi({ "GET /meta": META, "GET /deals": DEALS, "POST /deals/4/move": result });
    renderApp(<PipelineBoard />);

    await pickUp("Ferry deck");
    await press("{ArrowRight}", "{ArrowRight}", "{ArrowRight}", "[Space]");

    expect(await screen.findByText("Marked as Won. Close date set to today. Org 4 is now a customer.")).toBeTruthy();
  });

  it("puts the card back and says so when the move fails", async () => {
    mockApi({
      "GET /meta": META,
      "GET /deals": DEALS,
      "POST /deals/2/move": () => ({ status: 500, body: { detail: "Something went wrong" } }),
    });
    renderApp(<PipelineBoard />);

    await pickUp("Dock lights");
    await press("{ArrowRight}", "[Space]");

    expect(await screen.findByText("Couldn't move that deal, so it's back where it was.")).toBeTruthy();
    await waitFor(() => expect(cardNames("New")).toEqual(["Harbor refit", "Dock lights", "Sail loft"]));
    expect(cardNames("Qualified")).toEqual(["Ferry deck"]);
  });
});

describe("on phones and tablets", () => {
  function menuButton(name: string) {
    return within(card(name).parentElement!).getByRole("button", { name: "Move deal" });
  }

  it("picks a card up after a 6px mouse move, or a touch held 250ms within 5px", () => {
    expect(PICK_UP).toEqual({ mouse: { distance: 6 }, touch: { delay: 250, tolerance: 5 } });
  });

  it("gives every card a Move deal button, beside its link rather than in it", () => {
    showBoard();
    const button = menuButton("Dock lights");
    expect(card("Dock lights").contains(button)).toBe(false);
    expect(button.getAttribute("aria-haspopup")).toBe("menu");
  });

  it("opens one menu for the whole board, at the card pressed, and moves the card from it", async () => {
    const { onMove } = showBoard();
    await user().click(menuButton("Dock lights"));
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    await user().click(screen.getByRole("menuitem", { name: "Qualified" }));
    expect(onMove).toHaveBeenCalledWith({ dealId: 2, stage: "qualified", beforeDealId: 4 });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("doesn't pick a card up when its menu button is pressed", async () => {
    const { onMove } = showBoard();
    const button = menuButton("Harbor refit");
    button.focus();
    await press("[Space]");
    // A picked-up card shows twice: in its place and lifted.
    expect(screen.getAllByText("Harbor refit")).toHaveLength(1);
    expect(screen.getByRole("menu", { name: "Move deal" })).toBeTruthy();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("shows the stage strip only in the compact layout", () => {
    showBoard();
    expect(screen.queryByRole("navigation", { name: "Stages" })).toBeNull();
    setScreen({ layout: "compact" });
    expect(screen.getByRole("navigation", { name: "Stages" })).toBeTruthy();
    setScreen({ layout: "medium" });
    expect(screen.queryByRole("navigation", { name: "Stages" })).toBeNull();
  });

  it("names the stage nearest the middle of the compact board as it scrolls", () => {
    setScreen({ layout: "compact" });
    showBoard();
    const board = screen.getByTestId("board");
    const strip = within(screen.getByRole("navigation", { name: "Stages" }));
    expect(strip.getByRole("button", { name: "New" }).getAttribute("aria-current")).toBe("true");
    // The board's middle over the Proposal column, as if swiped two stages on.
    board.getBoundingClientRect = () => rect(2 * COLUMN_WIDTH + 95, 0, 0, 800);
    fireEvent.scroll(board);
    expect(strip.getByRole("button", { name: "Proposal" }).getAttribute("aria-current")).toBe("true");
  });

  it("scrolls the board to a stage when its name is tapped", async () => {
    setScreen({ layout: "compact" });
    showBoard();
    const board = screen.getByTestId("board");
    const scrolled = vi.spyOn(board, "scrollTo");
    await user().click(screen.getByRole("button", { name: "Won" }));
    expect(scrolled).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
  });
});
