// Starting and stopping child processes the same way on macOS, Linux and Windows.
// Only Node built-ins, because `npm run dev` runs before `npm install` has.
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const isWindows = process.platform === 'win32';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A command name as this system spells it: npm is npm.cmd on Windows. */
export function bin(name) {
  return isWindows && (name === 'npm' || name === 'npx') ? `${name}.cmd` : name;
}

/** Runs a command to the end, showing its output. Resolves with its exit code. */
export function run(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(bin(command), args, {
      cwd: ROOT,
      stdio: 'inherit',
      shell: isWindows,
      ...options,
      env: { ...process.env, ...options.env },
    });
    child.on('error', () => resolve(127));
    child.on('exit', (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });
}

/** Starts a long-running process in its own group, so it can be stopped with everything it started. */
export function start(command, args, options = {}) {
  return spawn(bin(command), args, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: isWindows,
    detached: !isWindows,
    ...options,
    env: { ...process.env, ...options.env },
  });
}

/** Stops a process and every process it started. */
export function stop(child) {
  if (!child || child.exitCode !== null || child.pid === undefined) return;
  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    // already gone
  }
}

/** True when nothing is listening on the port at that host. */
export function portFree(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, host);
  });
}

/** Waits until the URL answers with a status below 500, or the time runs out. */
export async function waitForUrl(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.status < 500) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

/** Whether a command can be found at all. */
export function available(command, args = ['--version']) {
  const result = spawnSync(bin(command), args, { stdio: 'ignore', shell: isWindows });
  return result.status === 0;
}
