import { afterEach, describe, expect, it } from "vitest";

import { forgetMode, refuseStorage } from "../test-utils";
import { applyMode, readMode } from "./theme";

function isDark() {
  return document.documentElement.classList.contains("dark");
}

afterEach(forgetMode);

describe("reading the remembered mode", () => {
  it("is light when nothing is stored", () => {
    expect(readMode()).toBe("light");
  });

  it("is dark when dark is stored", () => {
    localStorage.setItem("accountable-mode", "dark");
    expect(readMode()).toBe("dark");
  });

  it.each(["light", "Dark", "", "night"])("reads %j as light", (stored) => {
    localStorage.setItem("accountable-mode", stored);
    expect(readMode()).toBe("light");
  });

  it("is light, with nothing thrown, when the browser refuses storage", () => {
    refuseStorage("getItem");
    expect(readMode()).toBe("light");
  });
});

describe("applying a mode", () => {
  it("shows dark mode and remembers it", () => {
    applyMode("dark");
    expect(isDark()).toBe(true);
    expect(readMode()).toBe("dark");
  });

  it("shows light mode and remembers it", () => {
    applyMode("dark");
    applyMode("light");
    expect(isDark()).toBe(false);
    expect(readMode()).toBe("light");
  });

  it("still changes the mode when the browser won't store it", () => {
    refuseStorage("setItem");
    expect(() => applyMode("dark")).not.toThrow();
    expect(isDark()).toBe(true);
  });
});
