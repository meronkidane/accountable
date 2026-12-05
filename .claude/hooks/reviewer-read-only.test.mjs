import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { ALLOWED, refusal } from "./reviewer-read-only.mjs";

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), "reviewer-read-only.mjs");

describe("the reviewer's shell", () => {
  it.each([
    "git diff --merge-base main",
    "git diff --stat --merge-base main",
    "git diff main...HEAD --name-only",
    "git log --oneline main..HEAD",
    'git log --oneline --all --grep="harness improved"',
    "git show 7d0dc3f",
    "git show 7d0dc3f:docs/spec.md",
    "git status --short",
    "git ls-files --others --exclude-standard",
    "git merge-base main HEAD",
    "git rev-parse --abbrev-ref HEAD",
    "git grep -n useToday -- frontend/src",
    "git -C frontend log -1",
    "git --no-pager log -3",
  ])("runs the git commands a review needs: %s", (command) => {
    expect(refusal(command)).toBeNull();
  });

  it.each([
    'grep -rn "useToday" frontend/src',
    "rg -n parseISO frontend/src",
    "find e2e -name '*.spec.ts'",
    "head -n 50 docs/spec.md",
    "wc -l < docs/spec.md",
    "cd frontend && ls",
  ])("searches and reads files: %s", (command) => {
    expect(refusal(command)).toBeNull();
  });

  it.each([
    "git diff main | head -200",
    "git log --format=%an | sort | uniq -c",
    "git diff main 2>/dev/null || git diff origin/main",
    "cat AGENTS.md 2>&1 | head",
    "ls docs/changes; git branch --show-current",
    "git log main..HEAD --stat\ngit status --short",
    "git status # what isn't committed yet",
  ])("joins commands, and sends output nowhere but /dev/null: %s", (command) => {
    expect(refusal(command)).toBeNull();
  });

  it.each(['grep -E "a|b" docs/spec.md', "grep -n '$(' scripts/dev.mjs", "git log --format='%h %s; done' -5"])(
    "reads quoted text as text: %s",
    (command) => {
      expect(refusal(command)).toBeNull();
    },
  );

  it.each(["git branch --show-current", "git branch -a --contains 7d0dc3f", "git branch --list 'dark*'"])(
    "lets git branch list branches: %s",
    (command) => {
      expect(refusal(command)).toBeNull();
    },
  );

  it.each([
    ["npm test", "npm"],
    ["uv run pytest", "uv"],
    ["rm -rf data", "rm"],
    ["touch notes.md", "touch"],
    ["sed -i s/a/b/ AGENTS.md", "sed"],
    ["cat a | tee b", "tee"],
    ["ls | xargs rm", "xargs"],
    ["/bin/rm data/accountable.db", "/bin/rm"],
    ["git checkout main", "git checkout"],
    ["git commit -m wip", "git commit"],
    ["git stash", "git stash"],
    ["git reset --hard", "git reset"],
    ["git add .", "git add"],
    ["git push", "git push"],
    ["git branch new-branch", "new-branch"],
    ["git branch -D old", "-D"],
  ])("refuses what can change files, git or the data: %s", (command, culprit) => {
    expect(refusal(command)).toContain(culprit);
  });

  it.each([
    ["git diff --output=patch.diff", "--output"],
    ["git diff --ext-diff", "--ext-diff"],
    ["git grep -Ovim useToday", "-Ovim"],
    ["git -c core.pager=less log", "-c"],
    ["find . -name '*.db' -delete", "-delete"],
    ["find . -exec rm {} \\;", "-exec"],
    ["sort -o sorted.txt names.txt", "-o"],
    ["uniq names.txt unique.txt", "names.txt"],
    ["rg --pre ./convert useToday", "--pre"],
  ])("refuses options that make a reading command write or run a program: %s", (command, culprit) => {
    expect(refusal(command)).toContain(culprit);
  });

  it.each(["git log > log.txt", "echo note >> notes.md", "git diff >& out.diff", "git diff &> out.diff"])(
    "refuses output sent to a file: %s",
    (command) => {
      expect(refusal(command)).toContain("writes to a file");
    },
  );

  it.each([
    "git diff $(git merge-base main HEAD)",
    "git show `git rev-parse HEAD`",
    'grep useToday "$(cat files.txt)"',
    "diff <(git show a:f) <(git show b:f)",
    "(cd frontend && rm -rf dist)",
    "git log &",
    "cat <<EOF\nnotes\nEOF",
    "GIT_EXTERNAL_DIFF=./x git diff",
  ])("refuses ways to run a command it hasn't checked: %s", (command) => {
    expect(refusal(command)).not.toBeNull();
  });

  it("refuses a command it can't split", () => {
    expect(refusal("echo 'unclosed")).toContain("quote");
  });
});

describe("the hook", () => {
  const run = (input) => spawnSync(process.execPath, [HOOK], { input: JSON.stringify(input), encoding: "utf8" });

  it("refuses a command that writes, saying why and what the reviewer can run instead", () => {
    const result = run({ tool_name: "Bash", tool_input: { command: "git commit -m wip" } });

    expect(result.status).toBe(2);
    expect(result.stderr).toContain("git commit");
    expect(result.stderr).toContain(ALLOWED);
  });

  it("lets a command that reads go ahead without a word", () => {
    const result = run({ tool_name: "Bash", tool_input: { command: "git diff --merge-base main" } });

    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("leaves the other tools alone", () => {
    expect(run({ tool_name: "Read", tool_input: { file_path: "AGENTS.md" } }).status).toBe(0);
  });
});
