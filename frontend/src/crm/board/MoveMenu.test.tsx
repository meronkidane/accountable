import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { user } from "../../test-utils";
import { columns, type Move } from "../deals";
import type { Deal, Stage } from "../queries";
import { MoveMenu, type MenuFor } from "./MoveMenu";

function deal(id: number, stage: Stage, position: number): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: 1000,
    probability: 40,
    expected_revenue: 400,
    close_date: "2027-01-31",
    position,
  };
}

const COLUMNS = columns([deal(1, "proposal", 0), deal(2, "proposal", 1), deal(3, "proposal", 2), deal(4, "won", 0)]);

/** A card's wrapper and its menu button, as the board draws them. */
function cardButton(dealId: number) {
  const wrapper = document.createElement("div");
  wrapper.dataset.dealId = String(dealId);
  const button = document.createElement("button");
  button.dataset.moveMenu = "";
  wrapper.append(button);
  document.body.append(wrapper);
  return button;
}

afterEach(() => {
  for (const wrapper of document.querySelectorAll("body > [data-deal-id]")) wrapper.remove();
});

function showMenu(dealId: number | null) {
  const onMove = vi.fn<(move: Move) => void>();
  const onClose = vi.fn();
  const menuFor: MenuFor | null = dealId === null ? null : { dealId, button: cardButton(dealId) };
  const shown = render(<MoveMenu columns={COLUMNS} menuFor={menuFor} onMove={onMove} onClose={onClose} />);
  return { onMove, onClose, menuFor, ...shown };
}

function items() {
  return within(screen.getByRole("menu", { name: "Move deal" }))
    .getAllByRole("menuitem")
    .map((item) => item.textContent);
}

describe("a card's move menu", () => {
  it("is closed until a card's button opens it", () => {
    showMenu(null);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("offers every other stage, then up and down, for a card in the middle of its column", () => {
    showMenu(2);
    expect(screen.getByText("Move to")).toBeTruthy();
    expect(items()).toEqual(["New", "Qualified", "Negotiation", "Won", "Lost", "Move up", "Move down"]);
  });

  it("leaves out Move up at the top of a column, and Move down at the bottom", () => {
    const { unmount } = showMenu(1);
    expect(items()).not.toContain("Move up");
    expect(items()).toContain("Move down");
    unmount();
    showMenu(3);
    expect(items()).toContain("Move up");
    expect(items()).not.toContain("Move down");
  });

  it("has neither for the only card in its column", () => {
    showMenu(4);
    expect(items()).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Lost"]);
  });

  it("moves the card to the top of the stage chosen, as a drop there would", async () => {
    const { onMove } = showMenu(2);
    await user().click(screen.getByRole("menuitem", { name: "Won" }));
    expect(onMove).toHaveBeenCalledWith({ dealId: 2, stage: "won", beforeDealId: 4 });
  });

  it("moves the card up or down one place", async () => {
    const first = showMenu(2);
    await user().click(screen.getByRole("menuitem", { name: "Move up" }));
    expect(first.onMove).toHaveBeenCalledWith({ dealId: 2, stage: "proposal", beforeDealId: 1 });
    first.unmount();

    const second = showMenu(2);
    await user().click(screen.getByRole("menuitem", { name: "Move down" }));
    expect(second.onMove).toHaveBeenCalledWith({ dealId: 2, stage: "proposal", beforeDealId: null });
  });

  it("closes with Escape and gives focus back to the card's button", async () => {
    const { onClose, menuFor, rerender, onMove } = showMenu(2);
    await user().keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
    rerender(<MoveMenu columns={COLUMNS} menuFor={null} onMove={onMove} onClose={onClose} />);
    expect(document.activeElement).toBe(menuFor!.button);
  });

  it("makes its items 44px tall on a touch screen", () => {
    showMenu(2);
    for (const item of screen.getAllByRole("menuitem")) expect(item.className).toContain("touch:h-11");
  });
});
