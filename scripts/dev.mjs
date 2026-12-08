// npm run dev: settings, setup, port check, both servers, then the address.
// With --local (npm run dev:local) it ignores the settings file and uses a local
// SQLite database and a stand-in for Supabase Auth instead, so nothing shared is touched.
// With --local --wifi, phones and tablets on the same Wi-Fi can open it too.

import net from "node:net";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { STAND_IN_PUBLISHABLE_KEY, TEST_ACCOUNT, startStandIn } from "./auth-stand-in.mjs";
import { ROOT, loadSettings, requireSettings, setup, sqliteUrl, start } from "./setup.mjs";

export const WIFI_NEEDS_LOCAL =
  "The Wi-Fi option works only with npm run dev:local, so the shared data stays off the network.";
export const NO_NETWORK = "No Wi-Fi or network connection found.";

/** Why the Wi-Fi option can't run, or null if it can. It never runs on the shared data. */
export function wifiRefusal({ wifi, local }) {
  return wifi && !local ? WIFI_NEEDS_LOCAL : null;
}

/**
 * The computer's IPv4 addresses that a phone on the same network could open, one per network.
 * Loopback can't be reached from a phone, and nor can a link-local address, which a computer
 * gives itself when no network answers.
 */
export function networkAddresses(interfaces = networkInterfaces()) {
  const addresses = Object.values(interfaces)
    .flat()
    .filter((item) => item && (item.family === "IPv4" || item.family === 4) && !item.internal)
    .map((item) => item.address)
    .filter((address) => !address.startsWith("169.254."));
  return [...new Set(addresses)];
}

/** What to open on a phone or tablet, one line for each network the computer is on. */
export function wifiLines(addresses, port) {
  return addresses.map((address) => `On a phone or tablet on the same Wi-Fi, open http://${address}:${port}`);
}

const local = process.argv.includes("--local");
const wifi = process.argv.includes("--wifi");
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8765);
const authPort = Number(process.env.ACCOUNTABLE_AUTH_PORT ?? 8766);
const READY_TIMEOUT_MS = 60_000;

// "localhost" can reach either address, so another app on ::1 would take the
// browser's requests even though 127.0.0.1 looks free.
function portIsFree(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", (error) => resolve(error.code !== "EADDRINUSE"));
    server.listen(port, host, () => server.close(() => resolve(true)));
  });
}

async function stopIfTaken(port) {
  const free = (await portIsFree(port, "127.0.0.1")) && (await portIsFree(port, "::1"));
  if (!free) {
    console.error(`Port ${port} is in use. Is Accountable already running?`);
    process.exit(1);
  }
}

// Any reply counts, since /api/meta answers 401 to a request without a sign-in.
async function answers(url) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(1000) });
    return true;
  } catch {
    return false;
  }
}

async function waitUntilReady(isRunning) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline && isRunning()) {
    const ready =
      (await answers(`http://127.0.0.1:${apiPort}/api/meta`)) && (await answers(`http://127.0.0.1:${webPort}/`));
    if (ready) return true;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

/** The settings for --local: a local database and this computer's own stand-in. */
async function localSettings() {
  await stopIfTaken(authPort);
  const standIn = await startStandIn({ port: authPort });
  return {
    DATABASE_URL: sqliteUrl(path.join(ROOT, "data", "accountable.db")),
    SUPABASE_URL: standIn.url,
    SUPABASE_PUBLISHABLE_KEY: STAND_IN_PUBLISHABLE_KEY,
  };
}

async function main() {
  const refusal = wifiRefusal({ wifi, local });
  if (refusal) {
    console.error(refusal);
    process.exit(1);
  }
  const addresses = wifi ? networkAddresses() : [];
  if (wifi && addresses.length === 0) {
    console.error(NO_NETWORK);
    process.exit(1);
  }

  if (!local) {
    loadSettings();
    requireSettings();
  }
  setup();
  await stopIfTaken(webPort);
  await stopIfTaken(apiPort);
  const settings = local ? await localSettings() : {};

  const node = JSON.stringify(process.execPath);
  const concurrently = path.join(ROOT, "node_modules", "concurrently", "dist", "bin", "index.js");
  const vite = JSON.stringify(path.join(ROOT, "node_modules", "vite", "bin", "vite.js"));
  const frontend = JSON.stringify(path.join(ROOT, "frontend"));

  const servers = start(
    process.execPath,
    [
      concurrently,
      "--raw",
      "--kill-others",
      `uv run --no-sync uvicorn accountable.main:app --host 127.0.0.1 --port ${apiPort} --log-level warning`,
      `${node} ${vite} ${frontend} --logLevel warn`,
    ],
    {
      env: {
        ...process.env,
        ...settings,
        ACCOUNTABLE_WEB_PORT: String(webPort),
        ACCOUNTABLE_API_PORT: String(apiPort),
        ACCOUNTABLE_WIFI: wifi ? "1" : "",
      },
    },
  );

  let running = true;
  servers.on("exit", (code) => {
    running = false;
    process.exit(code ?? 0);
  });

  // Ctrl+C reaches every process in the window on Mac and Linux, but a signal sent
  // to this process alone would not, so pass it on and wait for the servers to go.
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => servers.kill(signal));
  }

  if (await waitUntilReady(() => running)) {
    console.log(`\nAccountable is running at http://localhost:${webPort}`);
    if (local) {
      console.log(`Sign in as ${TEST_ACCOUNT.email} with the password ${TEST_ACCOUNT.password}.`);
      console.log("That account works only here, with the local stand-in for Supabase.");
    }
    for (const line of wifiLines(addresses, webPort)) console.log(line);
    console.log("Keep this window open while you use it. Press Ctrl+C to stop.\n");
  } else if (running) {
    console.error("Accountable didn't start in time.");
    servers.kill("SIGTERM");
  }
}

// Imported by its tests, which use the parts above without starting anything.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
