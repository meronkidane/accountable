import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "@playwright/test";

import { sqlitePath } from "./scripts/setup.mjs";
import { READY, unsafeTestDatabase } from "./scripts/test-plan.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));

// scripts/test.mjs picks the database once and passes it down. Anything but a SQLite
// file outside data/ could be real records, which a test's reset would wipe.
const refusal = unsafeTestDatabase(process.env.DATABASE_URL, root);
if (refusal) throw new Error(refusal);
const database = sqlitePath(process.env.DATABASE_URL)!;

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
    { name: "main", testIgnore: "stress.spec.ts" },
    // Timings only mean something on a quiet machine, so scripts/test.mjs runs these last and alone.
    { name: "speed", testMatch: "stress.spec.ts", fullyParallel: false },
  ],
  use: {
    channel: "chrome",
    // Each Chrome starts with no shader cache, and browsers compiling shaders side by
    // side can stall on macOS's shared Metal cache. A stalled GPU process stops the
    // page drawing, which hangs the test. Nothing here needs a real GPU.
    launchOptions: { args: ["--disable-gpu"] },
    viewport: { width: 1440, height: 900 },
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
