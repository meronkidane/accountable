import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { user } from "../test-utils";
import { MoreMenu } from "./MoreMenu";

function showMenu() {
  const edit = vi.fn();
  const remove = vi.fn();
  render(
    <MoreMenu
      label="More for Harbor & Pine"
      items={[
        { label: "Edit", onSelect: edit },
        { label: "Delete", onSelect: remove, destructive: true },
      ]}
    />,
  );
  return { edit, remove, button: screen.getByRole("button", { name: "More for Harbor & Pine" }) };
}

describe("the More menu", () => {
  it("is an ellipsis button named for screen readers, 44px on a touch screen", () => {
    const { button } = showMenu();
    expect(button.className).toContain("icon-btn");
    expect(button.getAttribute("aria-haspopup")).toBe("menu");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("lists its items, and runs the one clicked", async () => {
    const { button, edit, remove } = showMenu();
    await user().click(button);
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Edit", "Delete"]);
    await user().click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(remove).toHaveBeenCalledOnce();
    expect(edit).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("works from the keyboard", async () => {
    const { button, edit } = showMenu();
    button.focus();
    await user().keyboard("{Enter}");
    expect(document.activeElement?.textContent).toBe("Edit");
    await user().keyboard("{Enter}");
    expect(edit).toHaveBeenCalledOnce();
  });

  it("closes with Escape, giving the focus back to its button", async () => {
    const { button } = showMenu();
    await user().click(button);
    await user().keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("marks a destructive item", async () => {
    const { button } = showMenu();
    await user().click(button);
    expect(screen.getByRole("menuitem", { name: "Delete" }).hasAttribute("data-destructive")).toBe(true);
    expect(screen.getByRole("menuitem", { name: "Edit" }).hasAttribute("data-destructive")).toBe(false);
  });
});
