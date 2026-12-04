// npm run dev (RUN-1): installs what's missing, starts the backend and the frontend, and prints the address.
import path from 'node:path';
import { ROOT, portFree, start, stop, waitForUrl } from './lib/proc.mjs';
import { prepare } from './lib/setup.mjs';

const API_PORT = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);
const WEB_PORT = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const say = (line) => console.log(`\n${line}`);
const fail = (line) => {
  console.error(`\n${line}`);
  process.exit(1);
};

await prepare('npm run dev');

for (const [port, host, what] of [
  [API_PORT, '127.0.0.1', 'backend'],
  [WEB_PORT, 'localhost', 'frontend'],
]) {
  if (!(await portFree(port, host))) {
    fail(
      `Port ${port} is already in use, so the ${what} can't start. ` +
        'Is Accountable already running in another terminal? Stop that first, or close whatever is using the port.',
    );
  }
}

const env = { ACCOUNTABLE_API_PORT: String(API_PORT), ACCOUNTABLE_WEB_PORT: String(WEB_PORT) };
// RUN-7: the backend listens only on this computer.
const backend = start('uv', ['run', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', String(API_PORT)], {
  env,
});
const frontend = start(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')], {
  cwd: path.join(ROOT, 'frontend'),
  env,
});
const children = [backend, frontend];
let stopping = false;

function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  children.forEach(stop);
  setTimeout(() => process.exit(code), 300);
}

for (const child of children) {
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`\n${child === backend ? 'The backend' : 'The frontend'} stopped (exit code ${code}). Stopping Accountable.`);
      shutdown(1);
    }
  });
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('SIGHUP', () => shutdown(0));

const ready =
  (await waitForUrl(`http://127.0.0.1:${API_PORT}/api/health`, 120_000)) &&
  (await waitForUrl(`http://localhost:${WEB_PORT}/`, 60_000));
if (!ready && !stopping) {
  console.error('\nAccountable didn\'t start in time. The messages above say what went wrong.');
  shutdown(1);
} else if (!stopping) {
  say(`Accountable is running at http://localhost:${WEB_PORT}\nPress Ctrl+C to stop it.\n`);
}
