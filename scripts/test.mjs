// npm test: setup, one temporary folder, then every test layer, in three stages.
//
// 1. The quick checks, side by side. The unit tests fail if their coverage is under 80%.
// 2. The end-to-end tests, on as many workers as this machine can run well.
// 3. The speed tests, alone, because their timings need a quiet machine.
//
// With --quick, only the first stage runs. npm run check:quick uses that.
//
// The database is chosen here, once, because Playwright reads its config again
// in every worker: a path made there would differ between the servers and the resets.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { availableParallelism, tmpdir, totalmem } from "node:os";
import path from "node:path";

import { ROOT, ensureWebKit, setup, start } from "./setup.mjs";
import { chooseWorkers, testEnv } from "./test-plan.mjs";
import {
  changedDuringRun,
  changedWarning,
  readPlaywright,
  readPlaywrightProject,
  readPytest,
  readVitest,
  summarize,
} from "./test-report.mjs";

setup();

const quick = process.argv.includes("--quick");
// The end-to-end tests run in Playwright's WebKit as well as Chrome. CI runs --quick, without them.
if (!quick) ensureWebKit();

/** main runs every test in Chrome at laptop size, and the others the tests tagged @devices. */
const E2E_PROJECTS = ["main", "phone-chrome", "tablet-chrome", "phone-webkit", "tablet-webkit", "laptop-webkit"];
const startedAt = performance.now();

let workers;
try {
  workers = chooseWorkers({
    cores: availableParallelism(),
    memoryGb: totalmem() / 2 ** 30,
    requested: process.env.ACCOUNTABLE_TEST_WORKERS,
    webkit: !quick,
  });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const folder = mkdtempSync(path.join(tmpdir(), "accountable-test-"));
const report = (name) => path.join(folder, name);
const text = (file) => readFileSync(report(file), "utf8");

// Whatever is in the shell can't reach a test: testEnv swaps the real settings for test
// ones. Nothing here reads .env.
const env = {
  ...testEnv(process.env, report("test.db")),
  // Kept between runs to save filling it each time, and apart from the cache npm run dev uses.
  ACCOUNTABLE_VITE_CACHE: path.join(ROOT, "node_modules", ".vite-test"),
};

const node = process.execPath;
const bin = (...parts) => path.join(ROOT, "node_modules", ...parts);
const playwright = bin("@playwright", "test", "cli.js");
// The frontend's own TypeScript. The one at the root is older, because ESLint's parser needs it.
const frontendTsc = path.join(
  path.dirname(createRequire(path.join(ROOT, "frontend", "package.json")).resolve("typescript/package.json")),
  "bin",
  "tsc",
);

// Captured output loses its color unless the runner is told it's still wanted.
const color = process.stdout.isTTY && !process.env.NO_COLOR ? { FORCE_COLOR: "1" } : {};

const quickChecks = [
  {
    name: "Type check",
    command: node,
    args: [frontendTsc, "--noEmit", "-p", "frontend"],
  },
  {
    name: "Backend",
    command: "uv",
    // The coverage settings, 80% at least, are in pyproject.toml.
    args: [
      "run",
      "--no-sync",
      "pytest",
      "-q",
      "--cov",
      "--cov-report=term:skip-covered",
      `--junit-xml=${report("backend.xml")}`,
    ],
    read: () => readPytest(text("backend.xml")),
  },
  {
    name: "Frontend",
    command: node,
    args: [
      bin("vitest", "vitest.mjs"),
      "run",
      "--root",
      "frontend",
      "--reporter=default",
      "--reporter=json",
      `--outputFile.json=${report("frontend.json")}`,
      // The coverage settings, 80% at least, are in frontend/vite.config.ts.
      "--coverage",
      "--coverage.reporter=text-summary",
      `--coverage.reportsDirectory=${report("coverage")}`,
    ],
    read: () => readVitest(text("frontend.json"), ROOT),
  },
];

// In CI, each run also writes an HTML report to playwright-report/, which outlives the
// temporary folder, so CI can upload it when something fails.
const htmlReport = (project) =>
  process.env.CI ? { ACCOUNTABLE_E2E_HTML: path.join(ROOT, "playwright-report", project) } : {};

function browserLayer(name, projects, count) {
  const file = `${projects[0]}.json`;
  return {
    name,
    projects,
    command: node,
    args: [playwright, "test", ...projects.map((project) => `--project=${project}`)],
    live: true,
    env: { ACCOUNTABLE_TEST_WORKERS: String(count), ACCOUNTABLE_E2E_REPORT: report(file), ...htmlReport(projects[0]) },
    read: () => readPlaywright(text(file)),
    file,
  };
}

/**
 * One summary row per project of a run, so a failure on one device is named. A project whose
 * tests all passed still fails if the run itself failed without any test failing.
 */
function rowsPerProject(finishedRun, layer) {
  let json = null;
  try {
    json = text(layer.file);
  } catch {
    return [finishedRun];
  }
  const rows = layer.projects.map((project, index) => ({
    ...finishedRun,
    name: `${layer.name}, ${project}`,
    results: readPlaywrightProject(json, project, { withRunErrors: index === 0 }),
  }));
  const anyFailed = rows.some((row) => row.results.failed > 0);
  return rows.map((row) => ({
    ...row,
    code: row.results.failed > 0 || (finishedRun.code !== 0 && !anyFailed) ? 1 : 0,
  }));
}

function run(layer) {
  const began = performance.now();
  return new Promise((resolve) => {
    const child = start(layer.command, layer.args, {
      env: { ...env, ...(layer.live ? {} : color), ...layer.env },
      stdio: layer.live ? "inherit" : ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout?.on("data", (chunk) => (output += chunk));
    child.stderr?.on("data", (chunk) => (output += chunk));
    child.once("error", (error) => {
      output += `${error.message}\n`;
      resolve({ code: 1, output });
    });
    child.once("close", (code) => resolve({ code, output }));
  }).then(({ code, output }) => {
    if (!layer.live) console.log(`\n${layer.name}\n${output.trimEnd()}`);

    let results = null;
    try {
      results = layer.read?.() ?? null;
    } catch {
      // Nothing written, or something unreadable. Summarize treats both as a failure.
    }
    return { name: layer.name, code, ms: performance.now() - began, runsTests: Boolean(layer.read), results };
  });
}

/** Each source file's modification time, tracked or new, so an edit during the run can be named. */
function sourceTimes() {
  const listed = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  const times = new Map();
  for (const file of listed.split("\n").filter(Boolean)) {
    try {
      times.set(file, statSync(path.join(ROOT, file)).mtimeMs);
    } catch {
      // Deleted but still in git's index: missing at both ends counts as unchanged.
    }
  }
  return times;
}

const timesBefore = sourceTimes();
const finished = await Promise.all(quickChecks.map(run));

if (!quick) {
  console.log(`\nEnd-to-end tests, on ${workers} ${workers === 1 ? "worker" : "workers"}\n`);
  const endToEnd = browserLayer("End-to-end", E2E_PROJECTS, workers);
  finished.push(...rowsPerProject(await run(endToEnd), endToEnd));

  console.log("\nSpeed tests, on their own\n");
  finished.push(await run(browserLayer("Speed", ["speed"], 1)));
}

rmSync(folder, { recursive: true, force: true });

const summary = summarize(finished, performance.now() - startedAt);
console.log(summary.text + changedWarning(changedDuringRun(timesBefore, sourceTimes())));
process.exit(summary.passed ? 0 : 1);
