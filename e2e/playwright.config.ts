// End-to-end tests: their own backend (8001) and frontend (5174), with their own database,
// so they run even while the app is open and never touch your data.
import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API_PORT = 8001;
const WEB_PORT = 5174;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list']],
  outputDir: path.join(root, 'test-results'),
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    locale: 'en-US',
  },
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: root,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ACCOUNTABLE_TEST_MODE: '1', ACCOUNTABLE_DB: 'e2e/.data/test.db' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `node ${path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')} --bypass-lock`,
      cwd: path.join(root, 'frontend'),
      url: `http://localhost:${WEB_PORT}`,
      env: { ACCOUNTABLE_WEB_PORT: String(WEB_PORT), ACCOUNTABLE_API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
