// npm test: the frontend unit tests, the backend tests, then the end-to-end tests. Fails if any fails.
import path from 'node:path';
import { ROOT, run } from './lib/proc.mjs';
import { prepare } from './lib/setup.mjs';

await prepare('npm test');

const steps = [
  ['Frontend unit tests (Vitest)', 'npm', ['run', 'test', '-w', 'frontend']],
  ['Backend tests (pytest)', 'uv', ['run', 'pytest']],
  [
    'End-to-end tests (Playwright)',
    process.execPath,
    [path.join(ROOT, 'node_modules', '@playwright', 'test', 'cli.js'), 'test', '-c', 'e2e/playwright.config.ts'],
  ],
];

const failed = [];
for (const [name, command, args] of steps) {
  console.log(`\n=== ${name} ===\n`);
  if ((await run(command, args)) !== 0) failed.push(name);
}
if (failed.length) {
  console.error(`\nFailed: ${failed.join(', ')}`);
  process.exit(1);
}
console.log('\nAll tests passed.');
