// What npm run dev and npm test both need first: the npm packages, uv, and the Python packages.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, available, run } from './proc.mjs';

function needsInstall() {
  const modules = path.join(ROOT, 'node_modules');
  const lock = path.join(ROOT, 'package-lock.json');
  if (!fs.existsSync(modules)) return true;
  if (!fs.existsSync(lock)) return false;
  const marker = path.join(modules, '.package-lock.json');
  const installed = fs.existsSync(marker) ? fs.statSync(marker).mtimeMs : fs.statSync(modules).mtimeMs;
  return installed < fs.statSync(lock).mtimeMs;
}

/** Installs what's missing. `command` is how the person started it, such as "npm run dev", for the messages. */
export async function prepare(command) {
  const fail = (line) => {
    console.error(`\n${line}`);
    process.exit(1);
  };
  if (needsInstall()) {
    console.log('\nInstalling the npm packages. The first time needs the internet and can take a few minutes.');
    if ((await run('npm', ['install'])) !== 0) {
      fail(`npm install failed. Check your internet connection, then run ${command} again.`);
    }
  }
  if (!available('uv')) {
    fail(`uv isn't installed. Install it from https://docs.astral.sh/uv/ and run ${command} again.`);
  }
  console.log('\nChecking the Python packages with uv. The first time it fetches Python 3.12, which needs the internet.');
  if ((await run('uv', ['sync'])) !== 0) {
    fail(`uv sync failed. Check your internet connection, then run ${command} again.`);
  }
}
