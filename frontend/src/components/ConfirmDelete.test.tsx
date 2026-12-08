import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderApp, user } from "../test-utils";
import { ConfirmDelete } from "./ConfirmDelete";

function showConfirm(message: string | null = "This deletes 2 contacts.") {
  const onConfirm = vi.fn(async () => undefined);
  const onClose = vi.fn();
  renderApp(
    <ConfirmDelete
      title="Delete Harbor & Pine?"
      message={message}
      confirmLabel="Delete"
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  );
  return { onConfirm, onClose };
}

describe("confirming a delete", () => {
  it("gives Cancel the focus when it opens, so Enter never deletes by accident", () => {
    showConfirm();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
  });

  it("puts Delete above Cancel at full width in the compact layout, and side by side from medium", () => {
    showConfirm();
    const buttons = screen.getByRole("button", { name: "Delete" }).parentElement!;
    expect(buttons.className).toContain("flex-col-reverse");
    expect(buttons.className).toContain("gap-4");
    expect(buttons.className).toContain("md:flex-row");
    expect(screen.getByRole("button", { name: "Delete" }).className).toContain("max-md:w-full");
    expect(screen.getByRole("button", { name: "Cancel" }).className).toContain("max-md:w-full");
  });

  it("scrolls a long warning rather than cutting it off", () => {
    showConfirm();
    expect(screen.getByRole("alertdialog").className).toContain("overflow-y-auto");
    expect(screen.getByRole("alertdialog").className).toContain("max-h-full");
  });

  it("can't delete until it knows what's linked", () => {
    showConfirm(null);
    expect(screen.getByRole("button", { name: "Delete" }).hasAttribute("disabled")).toBe(true);
  });

  it("deletes, or closes with Cancel", async () => {
    const { onConfirm, onClose } = showConfirm();
    await user().click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});
