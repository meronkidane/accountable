// Stop hook: when Claude finishes a turn, run npm run check:quick. If it fails,
// block the stop once and send the failure back so Claude fixes it. Claude Code
// sets stop_hook_active on the next stop, and then this lets it stop, so it can't loop.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

// The project root first: the session's cwd is wherever Claude's last command
// left the shell, and from frontend/ npm finds no check:quick script.
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(npm, ["run", "check:quick"], {
  cwd: process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd(),
  encoding: "utf8",
  shell: process.platform === "win32",
  maxBuffer: 64 * 1024 * 1024,
});
if (result.status === 0) process.exit(0);

// The summary is at the end, and the failures just before it. Long output would
// crowd out the rest of the conversation, so only the end goes back.
const output = `${result.stdout ?? ""}${result.stderr ?? ""}${result.error ? `\n${result.error.message}` : ""}`;
const lines = output.trimEnd().split("\n");
const tail = lines.slice(-150).join("\n");
const cut = lines.length > 150 ? `(Only the last 150 of ${lines.length} lines.)\n` : "";
process.stderr.write(`npm run check:quick failed. Fix what it reports before finishing.\n${cut}${tail}\n`);
process.exit(2);
