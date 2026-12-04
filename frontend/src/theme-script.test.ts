import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { DARK_CLASS, MODE_KEY, readMode } from "./lib/theme";
import { forgetMode, refuseStorage } from "./test-utils";

const html = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "index.html"), "utf8");
const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
const script = head.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? "";

/** Runs the inline script from index.html, as the browser does before the first paint. */
function runScript() {
  new Function(script)();
}

function isDark() {
  return document.documentElement.classList.contains(DARK_CLASS);
}

afterEach(forgetMode);

describe("the inline script in index.html", () => {
  it("uses the same storage key and class name as lib/theme.ts", () => {
    expect(script).toContain(`"${MODE_KEY}"`);
    expect(script).toContain(`"${DARK_CLASS}"`);
  });

  it("applies dark mode when dark is stored, as readMode reads it", () => {
    localStorage.setItem(MODE_KEY, "dark");
    runScript();
    expect(isDark()).toBe(true);
    expect(readMode()).toBe("dark");
  });

  it.each([null, "light", "night"])("leaves light mode when %j is stored", (stored) => {
    if (stored !== null) localStorage.setItem(MODE_KEY, stored);
    runScript();
    expect(isDark()).toBe(false);
    expect(readMode()).toBe("light");
  });

  it("opens in light mode, with nothing thrown, when the browser refuses storage", () => {
    refuseStorage("getItem");
    expect(runScript).not.toThrow();
    expect(isDark()).toBe(false);
  });

  it("comes before the stylesheet, which is linked in the head so the first paint waits for it", () => {
    const link = head.indexOf('<link rel="stylesheet" href="/src/styles.css" />');
    expect(link).toBeGreaterThan(head.indexOf("<script>"));
  });
});

describe("main.tsx", () => {
  it("doesn't import the stylesheet, which would arrive after the first paint", () => {
    const main = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "main.tsx"), "utf8");
    expect(main).not.toContain("styles.css");
  });
});
