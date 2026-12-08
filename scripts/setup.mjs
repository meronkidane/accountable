// First-run setup and settings, shared by dev, start, test, seed and empty.
// Node built-ins only: on the first run, no npm package is installed yet.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const MIN_NODE_MAJOR = 24;

// npm writes package-lock.json and the hidden lockfile within a millisecond of
// each other, so a straight "is it newer" check could reinstall for no reason,
// and a needless install is what would break an offline start.
export const LOCKFILE_MARGIN_MS = 2000;

const UV_HELP = "Install uv from https://docs.astral.sh/uv/getting-started/installation/ and try again.";
const NODE_HELP = "Install the current LTS from https://nodejs.org and try again.";

export function nodeProblem(version) {
  const major = Number(String(version).replace(/^v/, "").split(".")[0]);
  if (Number.isInteger(major) && major >= MIN_NODE_MAJOR) return null;
  return `Accountable needs Node ${MIN_NODE_MAJOR} or later, and this computer has ${version}. ${NODE_HELP}`;
}

export function uvProblem(uvFound) {
  return uvFound ? null : `Accountable needs uv, which isn't installed. ${UV_HELP}`;
}

// Times are in milliseconds. installedTime is null when the hidden lockfile is missing.
export function needsInstall({ hasNodeModules, lockTime, installedTime }) {
  if (!hasNodeModules || installedTime === null) return true;
  return lockTime - installedTime > LOCKFILE_MARGIN_MS;
}

// What to do when npm install fails. With packages already there, the app can
// probably still run, so a dropped connection shouldn't stop it.
export function afterFailedInstall(hasNodeModules) {
  if (hasNodeModules) {
    return { stop: false, message: "Couldn't update the packages, so carrying on with the ones already installed." };
  }
  return { stop: true, message: "Couldn't install the packages. The first run needs an internet connection." };
}

// Windows can't run npm.cmd directly with spawn, so every process starts here.
export function commandFor(name, args, platform = process.platform) {
  if (platform === "win32" && name === "npm") return ["cmd.exe", ["/d", "/s", "/c", "npm", ...args]];
  return [name, args];
}

export function start(name, args, options = {}) {
  const [command, commandArgs] = commandFor(name, args);
  return spawn(command, commandArgs, { cwd: ROOT, stdio: "inherit", ...options });
}

export function runSync(name, args, options = {}) {
  const [command, commandArgs] = commandFor(name, args);
  return spawnSync(command, commandArgs, { cwd: ROOT, stdio: "inherit", ...options });
}

// Where each setting the browser needs lives in Supabase's dashboard.
const SUPABASE_SETTINGS = {
  SUPABASE_URL: "the Project URL, under the Connect button at the top of your project in Supabase's dashboard",
  SUPABASE_PUBLISHABLE_KEY:
    "the publishable key, under Project Settings, API Keys, in Supabase's dashboard (it starts sb_publishable_)",
};

/**
 * Reads .env into the environment, if it's there. A value already in the
 * environment wins, which is how Render's own settings take effect.
 */
export function loadSettings(file = path.join(ROOT, ".env")) {
  if (existsSync(file)) process.loadEnvFile(file);
}

/** Names the first Supabase setting that's missing and where to find it, or null if none is. */
export function missingSetting(env) {
  const name = Object.keys(SUPABASE_SETTINGS).find((setting) => !env[setting]?.trim());
  if (!name) return null;
  return `${name} isn't set. Put it in .env, as .env.example shows. It's ${SUPABASE_SETTINGS[name]}.`;
}

/** Stops with a plain message when a Supabase setting is missing. */
export function requireSettings(env = process.env) {
  const problem = missingSetting(env);
  if (problem) stop(problem);
}

/** The SQLAlchemy address of a SQLite file. An absolute path gives four slashes. */
export function sqliteUrl(file) {
  return `sqlite:///${path.resolve(file)}`;
}

/** The file a sqlite:/// address names, or null for anything that isn't a SQLite file. */
export function sqlitePath(url) {
  const match = /^sqlite:\/\/\/(.+)$/.exec(url ?? "");
  if (!match || match[1] === ":memory:") return null;
  return path.resolve(match[1].split("?")[0]);
}

function timeOf(file) {
  return existsSync(file) ? statSync(file).mtimeMs : null;
}

function stop(message) {
  console.error(message);
  process.exit(1);
}

export function setup() {
  const nodeIssue = nodeProblem(process.versions.node);
  if (nodeIssue) stop(nodeIssue);

  const uvFound = runSync("uv", ["--version"], { stdio: "ignore" }).status === 0;
  const uvIssue = uvProblem(uvFound);
  if (uvIssue) stop(uvIssue);

  const nodeModules = path.join(ROOT, "node_modules");
  const hasNodeModules = existsSync(nodeModules);
  const install = needsInstall({
    hasNodeModules,
    lockTime: timeOf(path.join(ROOT, "package-lock.json")),
    installedTime: timeOf(path.join(nodeModules, ".package-lock.json")),
  });
  if (install) {
    console.log("Installing what Accountable needs. This only takes a while the first time.");
    if (runSync("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"]).status !== 0) {
      const next = afterFailedInstall(hasNodeModules);
      if (next.stop) stop(next.message);
      console.warn(next.message);
    }
  }

  if (runSync("uv", ["sync", "--frozen", "--quiet"]).status !== 0) {
    stop("Couldn't set up the backend. The first run needs an internet connection.");
  }
}

/** What the bundle holds as SUPABASE_URL when sign-in goes through the page's own address. */
export const SAME_ORIGIN = "same-origin";

/**
 * Vite's server settings. Normally it listens on this computer alone. With the Wi-Fi option it
 * listens on every IPv4 address, and passes /api and the stand-in's /auth/v1 on to their servers
 * on 127.0.0.1, with the host set to 127.0.0.1 so the backend's trusted host check is unchanged.
 * The bundle then signs in at whichever address the phone opened.
 */
export function devServer({ wifi, apiPort, supabaseUrl }) {
  const api = `http://127.0.0.1:${apiPort}`;
  if (!wifi) return { host: "127.0.0.1", proxy: { "/api": api }, supabaseUrl };
  return {
    host: "0.0.0.0",
    proxy: {
      "/api": { target: api, changeOrigin: true },
      "/auth/v1": { target: supabaseUrl, changeOrigin: true },
    },
    supabaseUrl: SAME_ORIGIN,
  };
}

/** Where Playwright keeps a browser, from what `playwright install --dry-run` prints, or null. */
export function browserFolder(dryRunOutput) {
  return /Install location:\s*(\S+)/.exec(dryRunOutput)?.[1] ?? null;
}

/**
 * Fetches Playwright's WebKit if it isn't there yet. Only npm test's end-to-end tests need it.
 * `exists` and `run` are passed in so the tests can stand in for the disk and the download.
 */
export function ensureWebKit({ exists = existsSync, run = runSync } = {}) {
  const cli = path.join(ROOT, "node_modules", "@playwright", "test", "cli.js");
  const dryRun = run(process.execPath, [cli, "install", "--dry-run", "webkit"], { stdio: "pipe", encoding: "utf8" });
  const folder = browserFolder(String(dryRun.stdout ?? ""));
  if (folder && exists(folder)) return;
  console.log("Fetching Playwright's WebKit for the tests. This needs an internet connection, the first time only.");
  if (run(process.execPath, [cli, "install", "webkit"]).status !== 0) {
    stop("Couldn't fetch WebKit for the tests. Check your internet connection and try again.");
  }
}
