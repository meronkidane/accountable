// RUN-7: the backend and frontend answer on this computer only.
import os from 'node:os';
import { expect, test } from './fixtures';

const networkAddress = Object.values(os.networkInterfaces())
  .flat()
  .find((a) => a && a.family === 'IPv4' && !a.internal)?.address;

async function answers(url: string): Promise<boolean> {
  try {
    await fetch(url, { signal: AbortSignal.timeout(3000) });
    return true;
  } catch {
    return false;
  }
}

test('both answer on 127.0.0.1', async () => {
  expect(await answers('http://127.0.0.1:8001/api/health')).toBe(true);
  expect(await answers('http://localhost:5174/')).toBe(true);
});

test("both refuse connections on the computer's network address", async () => {
  test.skip(!networkAddress, 'This computer has no network address to try.');
  expect(await answers(`http://${networkAddress}:8001/api/health`)).toBe(false);
  expect(await answers(`http://${networkAddress}:5174/`)).toBe(false);
});
