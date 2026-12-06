import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it, vi } from "vitest";

import { DARK_CLASS, DEVICE_DARK, MODE_KEY, resetTheme, startTheme } from "./lib/theme";
import { fakeDevice, forgetMode, refuseStorage } from "./test-utils";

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

/** Whether lib/theme.ts, starting on a fresh page, shows the page dark. */
function themeTsShowsDark() {
  document.documentElement.classList.remove(DARK_CLASS);
  resetTheme();
  startTheme();
  return isDark();
}

afterEach(() => {
  resetTheme();
  forgetMode();
  vi.unstubAllGlobals();
});

describe("the inline script in index.html", () => {
  it("uses the same storage key, class name and media query as lib/theme.ts", () => {
    expect(script).toContain(`"${MODE_KEY}"`);
    expect(script).toContain(`"${DARK_CLASS}"`);
    expect(script).toContain(`"${DEVICE_DARK}"`);
  });

  // Every stored value against both device settings, so the two can't drift apart.
  const STORED = [null, "light", "dark", "system", "night", "Dark", ""];
  const cases = STORED.flatMap((stored) => (["light", "dark"] as const).map((device) => [stored, device] as const));

  it.each(cases)("agrees with lib/theme.ts when %j is stored on a %s device", (stored, device) => {
    fakeDevice(device);
    if (stored !== null) localStorage.setItem(MODE_KEY, stored);
    runScript();
    const scriptDark = isDark();
    expect(scriptDark).toBe(themeTsShowsDark());
    const expected = stored === "dark" || (stored !== "light" && device === "dark");
    expect(scriptDark).toBe(expected);
  });

  it.each(["light", "dark"] as const)(
    "opens on System, so the %s device's setting, with nothing thrown, when the browser refuses storage",
    (device) => {
      fakeDevice(device);
      refuseStorage("getItem");
      expect(runScript).not.toThrow();
      expect(isDark()).toBe(device === "dark");
    },
  );

  it("opens light, with nothing thrown, when the browser can't say what the device wants", () => {
    expect(runScript).not.toThrow();
    expect(isDark()).toBe(false);
  });

  it("comes before the stylesheet, which is linked in the head so the first paint waits for it", () => {
    const link = head.indexOf('<link rel="stylesheet" href="/src/styles.css" />');
    expect(link).toBeGreaterThan(head.indexOf("<script>"));
  });
});

describe("main.tsx", () => {
  const main = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "main.tsx"), "utf8");

  it("doesn't import the stylesheet, which would arrive after the first paint", () => {
    expect(main).not.toContain("styles.css");
  });

  it("takes up the remembered theme before the app mounts, so System follows the device from the start", () => {
    expect(main).toMatch(/^startTheme\(\);$/m);
    expect(main.indexOf("startTheme();")).toBeLessThan(main.indexOf("createRoot("));
  });
});
