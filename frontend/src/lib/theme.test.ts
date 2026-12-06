import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeDevice, forgetMode, refuseStorage } from "../test-utils";
import { applyTheme, currentTheme, readTheme, resetTheme, startTheme } from "./theme";

function isDark() {
  return document.documentElement.classList.contains("dark");
}

/** As if the page reloaded: the choice in force is forgotten and the remembered one taken up. */
function reload() {
  resetTheme();
  document.documentElement.classList.remove("dark");
  startTheme();
}

afterEach(() => {
  resetTheme();
  forgetMode();
  vi.unstubAllGlobals();
});

describe("reading the remembered theme", () => {
  it("is System when nothing is stored", () => {
    expect(readTheme()).toBe("system");
  });

  it.each(["light", "dark", "system"] as const)("is %s when %s is stored", (stored) => {
    localStorage.setItem("accountable-mode", stored);
    expect(readTheme()).toBe(stored);
  });

  it.each(["Dark", "", "night"])("reads %j as System", (stored) => {
    localStorage.setItem("accountable-mode", stored);
    expect(readTheme()).toBe("system");
  });

  it("is System, with nothing thrown, when the browser refuses storage", () => {
    refuseStorage("getItem");
    expect(readTheme()).toBe("system");
  });
});

describe("applying a theme", () => {
  it("shows Dark and remembers it, whatever the device says", () => {
    fakeDevice("light");
    applyTheme("dark");
    expect(isDark()).toBe(true);
    expect(readTheme()).toBe("dark");
  });

  it("shows Light and remembers it, whatever the device says", () => {
    fakeDevice("dark");
    applyTheme("dark");
    applyTheme("light");
    expect(isDark()).toBe(false);
    expect(readTheme()).toBe("light");
  });

  it.each(["light", "dark"] as const)("shows System as the device's %s and remembers it", (device) => {
    fakeDevice(device);
    applyTheme("system");
    expect(isDark()).toBe(device === "dark");
    expect(readTheme()).toBe("system");
  });

  it("is light on System when the browser can't say what the device wants", () => {
    applyTheme("system");
    expect(isDark()).toBe(false);
  });

  it("says which theme is in force", () => {
    localStorage.setItem("accountable-mode", "dark");
    expect(currentTheme()).toBe("dark");
    applyTheme("light");
    expect(currentTheme()).toBe("light");
  });
});

describe("following the device", () => {
  it("follows the device from the start when System is remembered", () => {
    const device = fakeDevice("light");
    startTheme();
    expect(isDark()).toBe(false);
    device.set("dark");
    expect(isDark()).toBe(true);
    device.set("light");
    expect(isDark()).toBe(false);
  });

  it("follows the device after System is chosen", () => {
    const device = fakeDevice("light");
    applyTheme("dark");
    applyTheme("system");
    expect(isDark()).toBe(false);
    device.set("dark");
    expect(isDark()).toBe(true);
  });

  it.each(["light", "dark"] as const)("stays %s when the device changes", (theme) => {
    const device = fakeDevice(theme === "dark" ? "light" : "dark");
    applyTheme("system");
    applyTheme(theme);
    device.set(theme === "dark" ? "dark" : "light");
    device.set(theme === "dark" ? "light" : "dark");
    expect(isDark()).toBe(theme === "dark");
  });
});

describe("when the browser refuses storage", () => {
  it("still changes the page, keeps the choice in force, and opens on System after a reload", () => {
    fakeDevice("light");
    refuseStorage("getItem");
    refuseStorage("setItem");
    startTheme();

    expect(() => applyTheme("dark")).not.toThrow();
    expect(isDark()).toBe(true);
    expect(currentTheme()).toBe("dark");

    reload();
    expect(currentTheme()).toBe("system");
    expect(isDark()).toBe(false);
  });
});
