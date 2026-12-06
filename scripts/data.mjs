// npm run seed and npm run empty: settings, setup, then cli.py with the keyboard attached.
// The settings come first, so cli.py's refusal sees the real DATABASE_URL.

import { loadSettings, runSync, setup } from "./setup.mjs";

loadSettings();
setup();

const command = ["run", "--no-sync", "python", "-m", "accountable.cli", ...process.argv.slice(2)];
process.exit(runSync("uv", command).status ?? 1);
