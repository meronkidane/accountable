import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { accessToken } from "../lib/auth";
import { resetTheme } from "../lib/theme";
import { fakeDevice, forgetMode, renderApp, sessionFor, signInForTests, user } from "../test-utils";
import { AccountMenu } from "./AccountMenu";

function isDark() {
  return document.documentElement.classList.contains("dark");
}

function menuButton() {
  return screen.getByRole("button", { name: "Account menu" });
}

/** Renders the menu, once the stored sign-in has been read. */
async function renderMenu(ui = <AccountMenu today="Mar 7, 2026" />) {
  renderApp(ui);
  return screen.findByRole("button", { name: "Account menu" });
}

async function openMenu() {
  await user().click(menuButton());
  return screen.findByRole("menu");
}

function themeChoice(name: string) {
  return screen.getByRole("menuitemradio", { name });
}

function checkedTheme() {
  return screen
    .getAllByRole("menuitemradio")
    .filter((item) => item.getAttribute("aria-checked") === "true")
    .map((item) => item.textContent);
}

afterEach(() => {
  resetTheme();
  forgetMode();
  vi.unstubAllGlobals();
});

describe("AccountMenu", () => {
  it("is a button labelled Account menu showing the person's initials", async () => {
    expect((await renderMenu()).textContent).toBe("DR");
  });

  it("shows one letter for someone with no display name", async () => {
    await renderMenu();
    signInForTests(sessionFor({ id: "sam-id", email: "sam@example.com" }));
    await waitFor(() => expect(menuButton().textContent).toBe("S"));
  });

  it("shows today's date at its top, for the layouts whose top bar has no room for it", async () => {
    await renderMenu();
    const date = within(await openMenu()).getByTestId("menu-date");
    expect(date.textContent).toBe("Mar 7, 2026");
    expect(date.className).toContain("lg:hidden");
  });

  it("shows the person's name and email, the theme choices and Sign out", async () => {
    await renderMenu();
    const menu = await openMenu();
    expect(menu.textContent).toContain("Dana Reyes");
    expect(menu.textContent).toContain("dana@example.com");
    expect(screen.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual(["Light", "Dark", "System"]);
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeTruthy();
  });

  it("marks System when nothing is remembered", async () => {
    await renderMenu();
    await openMenu();
    expect(checkedTheme()).toEqual(["System"]);
  });

  it("marks the remembered theme", async () => {
    localStorage.setItem("accountable-mode", "dark");
    await renderMenu();
    await openMenu();
    expect(checkedTheme()).toEqual(["Dark"]);
  });

  it("changes the theme, marks the new one and remembers it", async () => {
    fakeDevice("light");
    await renderMenu();
    await openMenu();

    await user().click(themeChoice("Dark"));
    expect(isDark()).toBe(true);
    expect(checkedTheme()).toEqual(["Dark"]);
    expect(localStorage.getItem("accountable-mode")).toBe("dark");

    await user().click(themeChoice("Light"));
    expect(isDark()).toBe(false);
    expect(checkedTheme()).toEqual(["Light"]);
  });

  it("follows the device after System is chosen", async () => {
    const device = fakeDevice("light");
    localStorage.setItem("accountable-mode", "light");
    await renderMenu();
    await openMenu();

    await user().click(themeChoice("System"));
    expect(isDark()).toBe(false);
    device.set("dark");
    expect(isDark()).toBe(true);
  });

  it("works by keyboard", async () => {
    await renderMenu();
    await user().tab();
    expect(document.activeElement).toBe(menuButton());

    await user().keyboard("{Enter}");
    await screen.findByRole("menu");
    // The first choice takes the focus, so Down moves to Dark.
    await waitFor(() => expect(document.activeElement).toBe(themeChoice("Light")));
    await user().keyboard("{ArrowDown}{Enter}");
    expect(isDark()).toBe(true);
    expect(checkedTheme()).toEqual(["Dark"]);
  });

  it("closes with Escape, back on the button", async () => {
    await renderMenu();
    await openMenu();
    await user().keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(document.activeElement).toBe(menuButton());
  });

  it("closes with a click elsewhere", async () => {
    await renderMenu(
      <>
        <p>Elsewhere</p>
        <AccountMenu today="Mar 7, 2026" />
      </>,
    );
    await openMenu();
    await user().click(screen.getByText("Elsewhere"));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("signs out", async () => {
    await renderMenu();
    await openMenu();
    await user().click(screen.getByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Account menu" })).toBeNull());
    expect(await accessToken()).toBeNull();
  });
});
