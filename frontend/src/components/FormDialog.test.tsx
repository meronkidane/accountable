import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderApp, setScreen, user } from "../test-utils";
import { Field } from "./Field";
import { FormDialog } from "./FormDialog";

function showForm(onSubmit = vi.fn(async () => undefined)) {
  const onClose = vi.fn();
  renderApp(
    <FormDialog title="Add contact" submitLabel="Save" onClose={onClose} onSubmit={onSubmit}>
      <Field label="Name" htmlFor="name">
        <input id="name" className="input" />
      </Field>
    </FormDialog>,
  );
  return { onClose, onSubmit };
}

describe("a form in a dialog", () => {
  it("names itself, and has one Cancel and one Save in every layout", () => {
    showForm();
    expect(screen.getByRole("dialog", { name: "Add contact" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
  });

  it("fills the screen in the compact layout, with Cancel at the top and Save at the foot", () => {
    showForm();
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("max-md:fixed");
    expect(dialog.className).toContain("max-md:h-[var(--shown-height,100dvh)]");
    expect(screen.getByRole("button", { name: "Cancel" }).className).toContain("max-md:absolute");
    expect(screen.getByRole("button", { name: "Save" }).className).toContain("max-md:w-full");
    expect(dialog.className).toContain("md:max-w-[520px]");
  });

  it("keeps what's typed when the device turns, since only CSS changes", async () => {
    showForm();
    await user().type(screen.getByLabelText("Name"), "Sam");
    const field = screen.getByLabelText("Name");
    setScreen({ layout: "compact" });
    setScreen({ layout: "wide" });
    expect(screen.getByLabelText("Name")).toBe(field);
    expect((field as HTMLInputElement).value).toBe("Sam");
  });

  it("follows the part of the screen the keyboard leaves showing", () => {
    const listeners: Record<string, () => void> = {};
    const visible = {
      height: 844,
      offsetTop: 0,
      addEventListener: (type: string, listener: () => void) => (listeners[type] = listener),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("visualViewport", visible);
    showForm();
    const dialog = screen.getByRole("dialog");
    expect(dialog.style.getPropertyValue("--shown-height")).toBe("844px");
    screen.getByLabelText("Name").focus();
    const shown = vi.spyOn(screen.getByLabelText("Name"), "scrollIntoView");
    Object.assign(visible, { height: 500, offsetTop: 40 });
    listeners.resize();
    expect(dialog.style.getPropertyValue("--shown-height")).toBe("500px");
    expect(dialog.style.getPropertyValue("--shown-top")).toBe("40px");
    expect(shown).toHaveBeenCalledWith({ block: "nearest" });
    vi.unstubAllGlobals();
  });

  it("saves, and closes with Cancel", async () => {
    const { onSubmit, onClose } = showForm();
    await user().click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledOnce();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});
