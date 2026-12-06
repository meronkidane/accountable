// npm start: the built app, served by FastAPI, the way Render runs it.
// The backend runs the migrations as it starts, before it answers.

import { existsSync } from "node:fs";
import path from "node:path";

import { ROOT, loadSettings, requireSettings, start } from "./setup.mjs";

loadSettings();
requireSettings();

if (!existsSync(path.join(ROOT, "frontend", "dist", "index.html"))) {
  console.error("There's no built app yet. Run npm run build first.");
  process.exit(1);
}

// Render says which port to use, and its requests arrive from outside the machine.
const onRender = Boolean(process.env.RENDER);
const port = process.env.PORT ?? "8765";
const host = onRender ? "0.0.0.0" : "127.0.0.1";

const server = start("uv", ["run", "--no-sync", "uvicorn", "accountable.main:app", "--host", host, "--port", port]);
server.on("exit", (code) => process.exit(code ?? 1));
// Ctrl+C reaches the backend by itself, but Render stops only this process, with SIGTERM.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill(signal));
}
if (!onRender) console.log(`Accountable will be at http://localhost:${port} once the backend has started.`);
