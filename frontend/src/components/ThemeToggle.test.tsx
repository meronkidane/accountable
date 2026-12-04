import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { readMode } from "../lib/theme";
import { forgetMode, user } from "../test-utils";
import { ThemeToggle } from "./ThemeToggle";

function isDark() {
  return document.documentElement.classList.contains("dark");
}

function icon() {
  return screen.getByRole("button").querySelector("[data-icon]")?.getAttribute("data-icon");
}

afterEach(forgetMode);

describe("ThemeToggle", () => {
  it("offers dark mode, with a moon, when the page is light", () => {
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeTruthy();
    expect(icon()).toBe("moon");
  });

  it("switches to dark mode and back", async () => {
    render(<ThemeToggle />);

    await user().click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(isDark()).toBe(true);
    expect(readMode()).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeTruthy();
    expect(icon()).toBe("sun");

    await user().click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(isDark()).toBe(false);
    expect(readMode()).toBe("light");
    expect(icon()).toBe("moon");
  });

  it.each(["{Enter}", " "])("switches from the keyboard with %j", async (key) => {
    render(<ThemeToggle />);
    await user().tab();
    expect(document.activeElement).toBe(screen.getByRole("button"));
    await user().keyboard(key);
    expect(isDark()).toBe(true);
  });

  it("starts in dark mode when the page was already dark", () => {
    localStorage.setItem("accountable-mode", "dark");
    document.documentElement.classList.add("dark");
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeTruthy();
    expect(icon()).toBe("sun");
  });
});
