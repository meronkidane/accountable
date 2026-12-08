import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig, type Project } from "@playwright/test";

import { sqlitePath } from "./scripts/setup.mjs";
import { READY, unsafeTestDatabase } from "./scripts/test-plan.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));

// scripts/test.mjs picks the database once and passes it down. Anything but a SQLite
// file outside data/ could be real records, which a test's reset would wipe.
const refusal = unsafeTestDatabase(process.env.DATABASE_URL, root);
if (refusal) throw new Error(refusal);
const database = sqlitePath(process.env.DATABASE_URL)!;

const LAPTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };

const CHROME = {
  channel: "chrome",
  // Each Chrome starts with no shader cache, and browsers compiling shaders side by
  // side can stall on macOS's shared Metal cache. A stalled GPU process stops the
  // page drawing, which hangs the test. Nothing here needs a real GPU.
  launchOptions: { args: ["--disable-gpu"] },
};
// Playwright's own WebKit, Safari's engine.
const WEBKIT = { browserName: "webkit" as const };

/** Tagged in a test's title or a describe's, for the tests that also run at phone and tablet size and in WebKit. */
export const DEVICES_TAG = "@devices";

function device(name: string, browser: object, viewport: { width: number; height: number }, touch: boolean): Project {
  return {
    name,
    grep: new RegExp(DEVICES_TAG),
    testIgnore: "stress.spec.ts",
    use: { ...browser, viewport, hasTouch: touch, isMobile: touch },
  };
}

/** The phone and tablet with touch, in Chrome and WebKit, and the laptop in WebKit. main is Chrome at laptop size. */
const DEVICE_PROJECTS = [
  device("phone-chrome", CHROME, PHONE, true),
  device("tablet-chrome", CHROME, TABLET, true),
  device("phone-webkit", WEBKIT, PHONE, true),
  device("tablet-webkit", WEBKIT, TABLET, true),
  device("laptop-webkit", WEBKIT, LAPTOP, false),
];

export const DEVICE_PROJECT_NAMES = DEVICE_PROJECTS.map((project) => project.name);

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.spec.ts",
  workers: Number(process.env.ACCOUNTABLE_TEST_WORKERS ?? 1),
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  timeout: 30_000,
  reporter: [
    ["list"],
    ["json", { outputFile: process.env.ACCOUNTABLE_E2E_REPORT }],
    // Set by scripts/test.mjs in CI only. The report keeps the screenshots of failures.
    ...(process.env.ACCOUNTABLE_E2E_HTML
      ? [["html", { outputFolder: process.env.ACCOUNTABLE_E2E_HTML, open: "never" }] as const]
      : []),
  ],
  outputDir: path.join(path.dirname(database), "playwright-results"),
  projects: [
    { name: "main", testIgnore: "stress.spec.ts", use: CHROME },
    ...DEVICE_PROJECTS,
    // Timings only mean something on a quiet machine, so scripts/test.mjs runs these last and alone.
    { name: "speed", testMatch: "stress.spec.ts", fullyParallel: false, use: CHROME },
  ],
  use: {
    viewport: LAPTOP,
    trace: "off",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node scripts/test-servers.mjs",
    wait: { stdout: new RegExp(READY) },
    cwd: root,
    reuseExistingServer: false,
  },
});
