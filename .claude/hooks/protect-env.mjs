// PreToolUse hook: refuses any change to .env, or to .env.* other than .env.example,
// the files .gitignore keeps out of git because they hold secrets.
// It covers the editing tools and shell commands that name such a file.

import { readFileSync } from "node:fs";
import path from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const tool = input.tool_name ?? "";
const args = input.tool_input ?? {};

const isEnvFile = (file) => {
  const name = path.basename(String(file));
  return name === ".env" || (name.startsWith(".env.") && name !== ".env.example");
};

// A word in a shell command that is, or ends in, .env or .env.something.
const ENV_IN_COMMAND = /(^|[\s/'"=<>|;&(])\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s'";&|)<>])/;

let blocked = false;
if (tool === "Bash") blocked = ENV_IN_COMMAND.test(String(args.command ?? ""));
else blocked = [args.file_path, args.notebook_path, args.path].some((file) => file && isEnvFile(file));

if (blocked) {
  process.stderr.write(
    ".env holds local secrets and is off limits to Claude. Ask the user to make this change to it themselves.\n",
  );
  process.exit(2);
}
