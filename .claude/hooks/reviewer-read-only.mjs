// PreToolUse hook for the reviewer subagent, set in .claude/agents/reviewer.md.
// The reviewer only reads, so its shell may run only commands that read: git's
// reading commands, grep, ls, cat and the like, joined by |, &&, || or ;. The
// command is split the way a POSIX shell splits it, and anything this can't show
// is read-only is refused, with a note on what the reviewer can run instead.

import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

class Refusal extends Error {}

function refuse(reason) {
  throw new Refusal(reason);
}

const RUNS_COMMANDS = "$( ), backticks and <( ) run other commands inside this one";
const SUBSHELL = "( ) runs commands in a subshell";

// ---- Splitting the command into words and operators

function addToWord(lexer, text) {
  lexer.word = (lexer.word ?? "") + text;
}

function endWord(lexer) {
  if (lexer.word !== null) lexer.tokens.push({ type: "word", value: lexer.word });
  lexer.word = null;
}

function addOperator(lexer, type, value) {
  endWord(lexer);
  lexer.tokens.push({ type, value });
  lexer.at += value.length;
}

const rest = (lexer) => lexer.text.slice(lexer.at);
const firstOf = (lexer, operators) => operators.find((operator) => rest(lexer).startsWith(operator));

function plain(lexer) {
  addToWord(lexer, lexer.text[lexer.at]);
  lexer.at += 1;
}

function blank(lexer) {
  endWord(lexer);
  lexer.at += 1;
}

function singleQuoted(lexer) {
  const end = lexer.text.indexOf("'", lexer.at + 1);
  if (end < 0) refuse("a quote isn't closed");
  addToWord(lexer, lexer.text.slice(lexer.at + 1, end));
  lexer.at = end + 1;
}

// Inside double quotes, $( ) and backticks still run commands.
function doubleQuoted(lexer) {
  let at = lexer.at + 1;
  let text = "";
  while (lexer.text[at] !== '"') {
    if (at >= lexer.text.length) refuse("a quote isn't closed");
    if (lexer.text[at] === "`" || lexer.text.startsWith("$(", at)) refuse(RUNS_COMMANDS);
    const escapes = lexer.text[at] === "\\" && '$`"\\'.includes(lexer.text[at + 1] || "?");
    text += lexer.text[escapes ? at + 1 : at];
    at += escapes ? 2 : 1;
  }
  addToWord(lexer, text);
  lexer.at = at + 1;
}

// A backslash makes the next character plain, and at the end of a line joins the next line on.
function escaped(lexer) {
  const next = lexer.text[lexer.at + 1];
  if (next !== undefined && next !== "\n") addToWord(lexer, next);
  lexer.at += 2;
}

function dollar(lexer) {
  if (lexer.text[lexer.at + 1] === "(") refuse(RUNS_COMMANDS);
  plain(lexer);
}

// A # at the start of a word starts a comment, which runs to the end of the line.
function comment(lexer) {
  if (lexer.word !== null) return plain(lexer);
  const end = lexer.text.indexOf("\n", lexer.at);
  lexer.at = end < 0 ? lexer.text.length : end;
}

function separator(lexer) {
  addOperator(lexer, "separator", lexer.text[lexer.at]);
}

function pipe(lexer) {
  addOperator(lexer, "separator", firstOf(lexer, ["||", "|&", "|"]));
}

function ampersand(lexer) {
  const operator = firstOf(lexer, ["&&", "&>>", "&>"]);
  if (!operator) refuse("a single & runs a command in the background");
  addOperator(lexer, operator === "&&" ? "separator" : "redirect", operator);
}

// A number just before > or < names the stream it redirects, as in 2>/dev/null.
function dropStreamNumber(lexer) {
  if (/^\d+$/.test(lexer.word ?? "")) lexer.word = null;
}

function output(lexer) {
  if (rest(lexer).startsWith(">(")) refuse(RUNS_COMMANDS);
  dropStreamNumber(lexer);
  addOperator(lexer, "redirect", firstOf(lexer, [">>", ">|", ">&", ">"]));
}

function input(lexer) {
  if (rest(lexer).startsWith("<(")) refuse(RUNS_COMMANDS);
  if (rest(lexer).startsWith("<<")) refuse("here-documents aren't needed to read");
  if (rest(lexer).startsWith("<>")) refuse("<> opens a file for writing");
  dropStreamNumber(lexer);
  addOperator(lexer, "redirect", firstOf(lexer, ["<&", "<"]));
}

const LEXERS = new Map([
  ["'", singleQuoted],
  ['"', doubleQuoted],
  ["\\", escaped],
  ["`", () => refuse(RUNS_COMMANDS)],
  ["$", dollar],
  ["#", comment],
  [" ", blank],
  ["\t", blank],
  ["\r", blank],
  ["\n", separator],
  [";", separator],
  ["|", pipe],
  ["&", ampersand],
  [">", output],
  ["<", input],
  ["(", () => refuse(SUBSHELL)],
  [")", () => refuse(SUBSHELL)],
]);

function tokenize(text) {
  const lexer = { text, at: 0, word: null, tokens: [] };
  while (lexer.at < text.length) (LEXERS.get(text[lexer.at]) ?? plain)(lexer);
  endWord(lexer);
  return lexer.tokens;
}

// ---- Grouping the words into commands, each with its redirects

function splitCommands(tokens) {
  const commands = [{ words: [], redirects: [] }];
  for (let at = 0; at < tokens.length; at += 1) {
    const token = tokens[at];
    if (token.type === "separator") commands.push({ words: [], redirects: [] });
    else if (token.type === "word") commands.at(-1).words.push(token.value);
    else {
      const target = tokens[at + 1];
      if (target?.type !== "word") refuse(`${token.value} has nothing after it`);
      commands.at(-1).redirects.push({ operator: token.value, target: target.value });
      at += 1;
    }
  }
  return commands;
}

// Reading a file is fine, and so is copying one stream into another, as in 2>&1.
// Output may go nowhere but /dev/null.
function checkRedirect({ operator, target }) {
  if (operator === "<") return;
  const fine = operator.endsWith("&") ? /^(\d+|-)$/.test(target) : target === "/dev/null";
  if (!fine) refuse(`${operator}${target} writes to a file`);
}

// ---- What each command may do

const refuseArgument = (isRisky, harm) => (args, program) => {
  const risky = args.find(isRisky);
  if (risky !== undefined) refuse(`${program} ${risky} ${harm}`);
};

const GIT_READERS = new Set([
  "diff",
  "log",
  "show",
  "status",
  "grep",
  "blame",
  "annotate",
  "ls-files",
  "ls-tree",
  "rev-parse",
  "rev-list",
  "merge-base",
  "cat-file",
  "shortlog",
  "describe",
  "name-rev",
  "for-each-ref",
  "show-ref",
  "diff-tree",
  "range-diff",
  "cherry",
  "whatchanged",
  "branch",
]);

// Options that make one of git's reading commands write a file or run a program.
const isRiskyGitOption = (subcommand, arg) =>
  arg === "--output" ||
  arg.startsWith("--output=") ||
  arg === "--ext-diff" ||
  (subcommand === "grep" && (/^-[A-Za-z]*O/.test(arg) || arg.startsWith("--open-files-in-pager")));

// git branch lists branches, but given a name it makes one, and -d, -m and -c delete, rename and copy.
const BRANCH_LISTS = new Set([
  "--show-current",
  "--list",
  "-l",
  "-a",
  "--all",
  "-r",
  "--remotes",
  "-v",
  "-vv",
  "--verbose",
  "-i",
  "--ignore-case",
  "--color",
  "--no-color",
  "--column",
  "--no-column",
  "--abbrev",
  "--no-abbrev",
]);
const BRANCH_TAKES_VALUE = new Set([
  "--contains",
  "--no-contains",
  "--merged",
  "--no-merged",
  "--points-at",
  "--sort",
  "--format",
]);

function checkBranch(args) {
  const listing = args.includes("--list") || args.includes("-l");
  for (let at = 0; at < args.length; at += 1) {
    const [option] = args[at].split("=");
    if (BRANCH_TAKES_VALUE.has(option)) at += args[at].includes("=") ? 0 : 1;
    else if (!BRANCH_LISTS.has(option) && !(listing && !option.startsWith("-"))) {
      refuse(`git branch ${args[at]} would make, delete, rename or copy a branch`);
    }
  }
}

// Before its command, git may take --no-pager and -C <folder>, and nothing else, such as -c, that changes what it runs.
function checkGit(args) {
  let at = 0;
  while (args[at]?.startsWith("-")) {
    if (args[at] === "--no-pager") at += 1;
    else if (args[at] === "-C") at += 2;
    else refuse(`git ${args[at]} can change what git runs`);
  }
  const [subcommand, ...rest] = args.slice(at);
  if (subcommand === undefined) return;
  if (!GIT_READERS.has(subcommand)) refuse(`git ${subcommand} isn't one of git's commands that only read`);
  refuseArgument((arg) => isRiskyGitOption(subcommand, arg), "writes a file or runs a program")(
    rest,
    `git ${subcommand}`,
  );
  if (subcommand === "branch") checkBranch(rest);
}

const FIND_ACTIONS = new Set([
  "-exec",
  "-execdir",
  "-ok",
  "-okdir",
  "-delete",
  "-fprint",
  "-fprint0",
  "-fprintf",
  "-fls",
]);

const PLAIN_READERS = [
  "cat",
  "head",
  "tail",
  "wc",
  "ls",
  "nl",
  "stat",
  "du",
  "grep",
  "egrep",
  "fgrep",
  "diff",
  "cmp",
  "comm",
  "cut",
  "tr",
  "column",
  "jq",
  "basename",
  "dirname",
  "realpath",
  "pwd",
  "echo",
  "printf",
  "cd",
  "true",
];

const READERS = new Map([
  ...PLAIN_READERS.map((name) => [name, () => {}]),
  ["rg", refuseArgument((arg) => arg === "--pre" || arg.startsWith("--pre="), "runs another program on each file")],
  ["sort", refuseArgument((arg) => /^-[A-Za-z]*o|^--(output|compress-program)/.test(arg), "writes a file")],
  ["uniq", refuseArgument((arg) => !arg.startsWith("-"), "can write to a file, so use uniq only after a pipe")],
  ["find", refuseArgument((arg) => FIND_ACTIONS.has(arg), "runs, deletes or writes")],
  ["git", checkGit],
]);

function checkCommand({ words, redirects }) {
  redirects.forEach(checkRedirect);
  const [program, ...args] = words;
  if (program === undefined) return;
  if (/^[A-Za-z_]\w*=/.test(program)) refuse("setting a variable before a command can change what it runs");
  const check = READERS.get(program);
  if (!check) refuse(`${program} isn't one of the commands that only read`);
  check(args, program);
}

/** Why the reviewer may not run this shell command, or null if it only reads. */
export function refusal(command) {
  try {
    splitCommands(tokenize(command)).forEach(checkCommand);
    return null;
  } catch (error) {
    if (error instanceof Refusal) return error.message;
    throw error;
  }
}

export const ALLOWED =
  `The reviewer only reads, so its shell runs only git ${[...GIT_READERS].join(", ")}` +
  ` (git branch only to list branches), and ${[...READERS.keys()].filter((name) => name !== "git").join(", ")},` +
  " joined by |, &&, || or ; with output going nowhere but /dev/null." +
  " Run each command on its own and use what it printed in the next, or use the Read, Grep and Glob tools.";

function isMain() {
  const script = process.argv[1];
  return script !== undefined && realpathSync(script) === realpathSync(fileURLToPath(import.meta.url));
}

if (isMain()) {
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const reason = input.tool_name === "Bash" ? refusal(String(input.tool_input?.command ?? "")) : null;
  if (reason) {
    process.stderr.write(`Refused: ${reason}. ${ALLOWED}\n`);
    process.exit(2);
  }
}
