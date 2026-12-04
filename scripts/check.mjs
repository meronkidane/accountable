// npm run check: every static check side by side, then npm test. It fails if any of them fails.
// With --quick, npm test leaves out the end-to-end and speed tests. npm run check:quick uses that.

import path from "node:path";

import { ROOT, setup, start } from "./setup.mjs";

const quick = process.argv.includes("--quick");
const node = process.execPath;
const bin = (...parts) => path.join(ROOT, "node_modules", ...parts);
const uv = (...args) => ({ command: "uv", args: ["run", "--no-sync", ...args] });

// Type checking runs inside npm test, as its first layer.
const staticChecks = [
  { name: "Prettier", command: node, args: [bin("prettier", "bin", "prettier.cjs"), "--check", "."] },
  { name: "ESLint", command: node, args: [bin("eslint", "bin", "eslint.js"), ".", "--max-warnings=0"] },
  { name: "ruff format", ...uv("ruff", "format", "--check", "backend") },
  { name: "ruff check", ...uv("ruff", "check", "backend") },
  { name: "ty", ...uv("ty", "check", "backend") },
  // History and the working folder. .gitleaks.toml lets the git-ignored .env hold secrets.
  { name: "gitleaks history", command: "gitleaks", args: ["git", "--no-banner", "--redact", "."] },
  { name: "gitleaks files", command: "gitleaks", args: ["dir", "--no-banner", "--redact", "."] },
];

function run(check) {
  const began = performance.now();
  return new Promise((resolve) => {
    const child = start(check.command, check.args, { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.once("error", (error) => {
      const missing = error.code === "ENOENT" ? ` ${check.command} isn't installed.` : "";
      resolve({ code: 1, output: `${error.message}.${missing}` });
    });
    child.once("close", (code) => resolve({ code, output }));
  }).then(({ code, output }) => {
    console.log(`\n${check.name}\n${output.trimEnd()}`);
    return { name: check.name, passed: code === 0, ms: performance.now() - began };
  });
}

function runTests() {
  const began = performance.now();
  const args = [path.join(ROOT, "scripts", "test.mjs"), ...(quick ? ["--quick"] : [])];
  return new Promise((resolve) => {
    console.log(`\nnpm test${quick ? ", without the end-to-end tests" : ""}\n`);
    start(node, args).once("close", (code) =>
      resolve({ name: quick ? "Unit tests" : "All tests", passed: code === 0, ms: performance.now() - began }),
    );
  });
}

function summarize(results) {
  const width = Math.max(...results.map((result) => result.name.length));
  const rows = results.map(
    (result) =>
      `  ${result.name.padEnd(width)}  ${(result.passed ? "passed" : "FAILED").padEnd(6)}  ${`${(result.ms / 1000).toFixed(1)}s`.padStart(7)}`,
  );
  const failing = results.filter((result) => !result.passed).map((result) => result.name);
  const verdict = failing.length === 0 ? "Every check passed." : `Failed: ${failing.join(", ")}.`;
  return ["", "Checks", ...rows, "", verdict].join("\n");
}

setup();
const results = await Promise.all(staticChecks.map(run));
results.push(await runTests());

console.log(summarize(results));
process.exit(results.every((result) => result.passed) ? 0 : 1);
