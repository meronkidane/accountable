import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const styles = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "styles.css"), "utf8");

/** The body of the first block that opens with `opening`, nested blocks included. */
function block(opening: string): string {
  const start = styles.indexOf(`${opening} {`);
  if (start < 0) throw new Error(`No ${opening} block in styles.css`);
  let depth = 0;
  for (let index = styles.indexOf("{", start); index < styles.length; index += 1) {
    if (styles[index] === "{") depth += 1;
    if (styles[index] === "}") depth -= 1;
    if (depth === 0) return styles.slice(styles.indexOf("{", start) + 1, index);
  }
  throw new Error(`The ${opening} block in styles.css never closes`);
}

function colorTokens(body: string): Record<string, string> {
  return Object.fromEntries(
    [...body.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
  );
}

const light = colorTokens(block("@theme"));

// Every value light mode had before dark mode, so light mode can't change by accident.
// The tokens added for dark mode carry the value of what they replaced.
const LIGHT_BEFORE_DARK_MODE = {
  page: "#f0f4f5",
  panel: "#ffffff",
  ink: "#073b4c",
  muted: "#4a6b76",
  "sea-green": "#06d6a0",
  "sea-green-text": "#047a5b",
  marigold: "#ffc145",
  "marigold-text": "#866522",
  coral: "#f78c6b",
  cerulean: "#118ab2",
  raspberry: "#ef476f",
  "sea-mist": "#cdd8db",
  "chip-info": "#107fa4",
  "chip-alert": "#d23e62",
  "late-tint": "#fdecf1",
  grid: "#e4ecee",
  midnight: "#073b4c",
  white: "#ffffff",
  "won-fill": "#073b4c",
  "won-ink": "#cdd8db",
  "won-soft": "#839da5",
  pill: "#f0f4f5",
  "quiet-line": "#cdd8db",
  scrim: "rgb(7 59 76 / 0.4)",
  "lift-shadow": "rgba(7, 59, 76, 0.22)",
  "dialog-shadow": "rgba(7, 59, 76, 0.24)",
  "popover-shadow": "rgba(7, 59, 76, 0.2)",
  "tooltip-shadow": "rgba(7, 59, 76, 0.18)",
};

describe("light mode", () => {
  it("keeps every color it had before dark mode", () => {
    expect(light).toEqual(LIGHT_BEFORE_DARK_MODE);
  });

  it("leaves the theme's variables live, so a class on <html> can change them", () => {
    expect(styles).not.toMatch(/^@theme\s+inline/m);
  });
});

const dark = { ...light, ...colorTokens(block("html.dark")) };
const MODES = { light, dark };

function luminance(hex: string) {
  const channels = (hex.slice(1).match(/../g) ?? []).map((pair) => parseInt(pair, 16) / 255);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The WCAG contrast ratio between two tokens in one mode. */
function contrast(mode: Record<string, string>, text: string, surface: string) {
  const [lighter, darker] = [luminance(mode[text]), luminance(mode[surface])].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

// Text on the token's surfaces, with its minimum. Focus rings need 3:1.
const PAIRS: [string, string, number][] = [
  ["ink", "panel", 4.5],
  ["ink", "page", 4.5],
  ["muted", "panel", 4.5],
  ["muted", "page", 4.5],
  ["sea-green-text", "panel", 4.5],
  ["sea-green-text", "page", 4.5],
  ["marigold-text", "panel", 4.5],
  ["marigold-text", "page", 4.5],
  ["won-ink", "won-fill", 4.5],
  ["ink", "late-tint", 4.5],
  ["ink", "pill", 4.5],
  ["midnight", "sea-green", 4.5],
  ["midnight", "marigold", 4.5],
  ["midnight", "coral", 4.5],
  ["white", "chip-info", 4.5],
  ["white", "chip-alert", 4.5],
  ["cerulean", "panel", 3],
  ["cerulean", "page", 3],
  // Decision 2: larger fills keep the exact brand colors, at these agreed figures.
  ["white", "cerulean", 3.96],
  ["white", "raspberry", 3.62],
];

describe("dark mode", () => {
  it("gives every token a dark value, so none can be added for light mode only", () => {
    expect(Object.keys(colorTokens(block("html.dark")))).toEqual(Object.keys(light));
  });

  it("tells the browser the page is dark, so date boxes and scrollbars follow", () => {
    expect(block("html.dark")).toMatch(/color-scheme:\s*dark/);
  });
});

describe.each(Object.entries(MODES))("contrast in %s mode", (_name, mode) => {
  it.each(PAIRS)("%s on %s reaches %s:1", (text, surface, minimum) => {
    expect(Number(contrast(mode, text, surface).toFixed(2))).toBeGreaterThanOrEqual(minimum);
  });
});
