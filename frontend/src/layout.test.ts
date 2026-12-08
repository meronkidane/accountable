import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const SOURCE = path.dirname(fileURLToPath(import.meta.url));

function filesIn(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const file = path.join(folder, name);
    return statSync(file).isDirectory() ? filesIn(file) : [file];
  });
}

function code(folder: string) {
  return filesIn(path.join(SOURCE, folder)).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file));
}

describe("the plan's layout rules", () => {
  it.each(["components", "lib"])("%s holds only what any area could use", (folder) => {
    for (const file of code(folder)) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/from "[^"]*\/crm\//);
    }
  });
});

describe("the three layouts", () => {
  // The test helpers stand in for the browser, so they answer its media queries.
  const helpers = new Set(["test-screen.ts", "test-utils.tsx", "test-setup.ts"]);
  const sources = code(".")
    .map((file) => path.relative(SOURCE, file))
    .filter((file) => !helpers.has(file));
  // lib/theme.ts asks for the device's light or dark setting, which isn't about the layout.
  const mayAskTheScreen = new Set(["lib/layout.ts", "lib/theme.ts"]);

  it.each(sources)("are chosen by styles.css and lib/layout.ts alone, not by %s", (file) => {
    const source = readFileSync(path.join(SOURCE, file), "utf8");
    // An arbitrary breakpoint, such as min-[900px]: or max-[600px]:, would be a width of its own.
    expect(source).not.toMatch(/\b(?:min|max)-\[[^\]]*\]:/);
    if (mayAskTheScreen.has(file)) return;
    expect(source).not.toMatch(/@media|\b(?:min|max)-(?:width|height)\s*:/);
    expect(source).not.toMatch(/\bmatchMedia\b/);
    expect(source).not.toMatch(/--breakpoint-/);
  });

  it.each(sources)("never show a control in %s on hover alone, which a touch screen can't do", (file) => {
    const classLists = readFileSync(path.join(SOURCE, file), "utf8").match(/["'`][^"'`]*["'`]/g) ?? [];
    const hoverOnly = classLists.filter(
      (classes) =>
        /(?:^|\s|["'`])(?:opacity-0|invisible|hidden)(?:\s|["'`])/.test(classes) &&
        /hover:(?:opacity-100|visible|block|flex|inline-flex)\b/.test(classes) &&
        !/focus/.test(classes),
    );
    expect(hoverOnly).toEqual([]);
  });

  it("names its widths once, in styles.css", () => {
    const styles = readFileSync(path.join(SOURCE, "styles.css"), "utf8");
    expect(styles).toMatch(/--breakpoint-md: 48rem;/);
    expect(styles).toMatch(/--breakpoint-lg: 64rem;/);
    expect(styles).toMatch(/@custom-variant touch \(@media \(any-pointer: coarse\)\);/);
  });
});

describe("talking to the backend", () => {
  it("only happens in the fetch client, so every reply gets the same error handling", () => {
    const callers = filesIn(SOURCE)
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.endsWith("test-utils.tsx"))
      .filter((file) => /\bfetch\(/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(SOURCE, file));
    expect(callers).toEqual(["lib/api.ts"]);
  });
});

describe("colors", () => {
  const styles = readFileSync(path.join(SOURCE, "styles.css"), "utf8");
  const tokens = new Set([...styles.matchAll(/--color-([a-z-]+):/g)].map((match) => match[1]));
  const palette =
    /\b(?:bg|text|border|fill|stroke|ring|outline|decoration|divide|placeholder|caret|accent|shadow|from|via|to)-(black|white|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)\b/g;

  const sources = code(".").map((file) => path.relative(SOURCE, file));

  it.each(sources)("are only named in styles.css, not in %s", (file) => {
    const source = readFileSync(path.join(SOURCE, file), "utf8");
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(source).not.toMatch(/(?<![a-z])(?:rgba?|hsla?|oklch|oklab)\(/);
    const notTokens = [...source.matchAll(palette)].filter((match) => !tokens.has(match[1]));
    expect(notTokens.map((match) => match[0])).toEqual([]);
  });

  it.each(sources)("in %s refer to tokens that exist", (file) => {
    const named = [...readFileSync(path.join(SOURCE, file), "utf8").matchAll(/--color-([a-z-]+)/g)].map(
      (match) => match[1],
    );
    expect(named.filter((name) => !tokens.has(name))).toEqual([]);
  });
});

describe("files that read data", () => {
  it("never pass a plain date to new Date, which reads it as UTC", () => {
    const allowed = /new Date\((\)|shown\))/; // shown comes from a date and time box, which has no zone either way.
    for (const file of code(".")) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        if (line.includes("new Date(")) expect(line, file).toMatch(allowed);
      }
    }
  });
});
