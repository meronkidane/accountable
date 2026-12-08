// How npm test shares out the machine. Used by the test scripts, playwright.config.ts
// and the end-to-end helpers, so they all agree on where each worker's servers are.

import path from "node:path";

import { STAND_IN_PUBLISHABLE_KEY } from "./auth-stand-in.mjs";
import { sqlitePath, sqliteUrl } from "./setup.mjs";

export const READY = "All test servers are up.";

export const MAX_WORKERS = 64;

// Measured on 10 cores: the time stops falling at 6 workers, and 8 to 12 are slower,
// because each worker is a browser, a backend and a Vite server.
const WORKERS_PER_CORE = 0.6;
// Each worker adds about 1GB, and the machine needs room for everything else it's doing.
// A WebKit worker takes about half as much again as a Chrome one.
const GB_PER_WORKER = 1;
const GB_PER_WEBKIT_WORKER = 1.5;
const GB_SET_ASIDE = 4;

/** Starts from cores and memory, so a smaller machine gets fewer workers rather than failures. */
export function chooseWorkers({ cores, memoryGb, requested, webkit = false }) {
  if (requested) {
    const count = Number(requested);
    if (!Number.isInteger(count) || count < 1 || count > MAX_WORKERS) {
      throw new Error(`ACCOUNTABLE_TEST_WORKERS must be a whole number from 1 to ${MAX_WORKERS}, not "${requested}".`);
    }
    return count;
  }
  const byCores = Math.floor(cores * WORKERS_PER_CORE);
  const byMemory = Math.floor((memoryGb - GB_SET_ASIDE) / (webkit ? GB_PER_WEBKIT_WORKER : GB_PER_WORKER));
  return Math.max(1, Math.min(byCores, byMemory, MAX_WORKERS));
}

/** Everything one Playwright worker has to itself, so workers can run side by side. */
export function stackFor(index, databaseUrl) {
  const database = sqlitePath(databaseUrl);
  const own = path.join(path.dirname(database), `worker-${index}`, path.basename(database));
  return {
    webPort: 5200 + index,
    apiPort: 8800 + index,
    authPort: 9000 + index,
    copyWebPort: 5300 + index,
    copyApiPort: 8900 + index,
    database: own,
    databaseUrl: sqliteUrl(own),
  };
}

// Every setting that could reach Supabase. The tests drop them all, rather than trust they're unset.
const REAL_SETTINGS = /^(DATABASE_URL|SUPABASE_.*|ACCOUNTABLE_DB)$/;

/** Nothing listens on port 9, so a test that reached for Supabase without a stand-in fails at once. */
export const NO_SUPABASE = "http://127.0.0.1:9";

/**
 * The environment every test runner gets: whatever is in the shell, with the real
 * settings swapped for test ones, so a test can never reach the shared data.
 */
export function testEnv(env, database) {
  const kept = Object.fromEntries(Object.entries(env).filter(([name]) => !REAL_SETTINGS.test(name)));
  return {
    ...kept,
    DATABASE_URL: sqliteUrl(database),
    SUPABASE_URL: NO_SUPABASE,
    SUPABASE_PUBLISHABLE_KEY: STAND_IN_PUBLISHABLE_KEY,
  };
}

/** Why a database address isn't safe for the tests, or null if it is. */
export function unsafeTestDatabase(url, root) {
  const file = sqlitePath(url);
  if (!file)
    return `Refusing to run against ${url ?? "nothing"}: the tests need a SQLite file. Run them with npm test.`;
  const fromData = path.relative(path.join(root, "data"), file);
  if (!fromData.startsWith("..") && !path.isAbsolute(fromData)) {
    return `Refusing to run against ${url}: that's where real data lives.`;
  }
  return null;
}
