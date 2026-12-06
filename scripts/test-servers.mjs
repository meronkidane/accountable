// Starts one stand-in for Supabase Auth, one backend and one Vite server for each
// Playwright worker, all at once. The stand-ins run in this process.
// Playwright's own webServer list starts them one after another, at about 1.4s each.

import { mkdirSync } from "node:fs";
import path from "node:path";

import { startStandIn } from "./auth-stand-in.mjs";
import { ROOT, runSync, start } from "./setup.mjs";
import { READY, stackFor } from "./test-plan.mjs";

const WAIT_MS = 60_000;

const vite = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
const workers = Number(process.env.ACCOUNTABLE_TEST_WORKERS);
const servers = [];

function stopEverything(message) {
  console.error(message);
  for (const { child } of servers) child.kill();
  process.exit(1);
}

async function standInOn(port) {
  try {
    return await startStandIn({ port });
  } catch {
    return stopEverything(`The stand-in for Supabase couldn't use port ${port}. Is something else using it?`);
  }
}

// Servers sharing an empty cache would all try to fill it, so it's filled first.
if (runSync(process.execPath, [vite, "optimize", "frontend", "--logLevel", "warn"]).status !== 0) {
  stopEverything("Couldn't prepare the frontend for the tests.");
}

// Each backend fetches its stand-in's keys when it starts, so the stand-ins come first.
const stacks = Array.from({ length: workers }, (_, index) => stackFor(index, process.env.DATABASE_URL));
const standIns = await Promise.all(stacks.map((stack) => standInOn(stack.authPort)));

stacks.forEach((stack, index) => {
  mkdirSync(path.dirname(stack.database), { recursive: true });
  const env = {
    ...process.env,
    DATABASE_URL: stack.databaseUrl,
    SUPABASE_URL: standIns[index].url,
    ACCOUNTABLE_WEB_PORT: String(stack.webPort),
    ACCOUNTABLE_API_PORT: String(stack.apiPort),
  };
  const apiPort = String(stack.apiPort);
  const backend = [
    "run",
    "--no-sync",
    "uvicorn",
    "accountable.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    apiPort,
    "--log-level",
    "warning",
  ];
  servers.push(
    { url: `http://127.0.0.1:${apiPort}/api/meta`, child: start("uv", backend, { env }) },
    {
      url: `http://127.0.0.1:${stack.webPort}/`,
      child: start(process.execPath, [vite, "frontend", "--logLevel", "warn"], { env }),
    },
  );
});

for (const { child, url } of servers) {
  child.on("exit", () => stopEverything(`The test server for ${url} stopped. Is something else using that port?`));
}

// Any reply counts: /api/meta answers 401 now that it needs a sign-in.
async function isUp(url) {
  try {
    await fetch(url);
    return true;
  } catch {
    return false;
  }
}

async function waitFor(url) {
  const deadline = Date.now() + WAIT_MS;
  while (!(await isUp(url))) {
    if (Date.now() > deadline) stopEverything(`The test server for ${url} didn't start in time.`);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

await Promise.all(servers.map(({ url }) => waitFor(url)));
console.log(READY);
