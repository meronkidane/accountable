// LOOK-2, RUN-6: with every request to another site blocked, the brand fonts load from the app and are used.
import { expect, test } from './fixtures';

test('the three brand fonts load with no other site reachable', async ({ page }) => {
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') elsewhere.push(r.url());
  });
  await page.goto('/');
  await page.getByRole('heading', { level: 1, name: 'Dashboard' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')),
  );
  for (const family of ['Instrument Sans Variable', 'Instrument Serif', 'JetBrains Mono Variable']) {
    expect(loaded, family).toContain(family);
  }
  const used = await page.evaluate(() => ({
    body: getComputedStyle(document.body).fontFamily,
    date: getComputedStyle(document.querySelector('h1 + p')!).fontFamily,
    figure: getComputedStyle(document.querySelector('.num')!).fontFamily,
  }));
  expect(used.body).toContain('Instrument Sans Variable');
  expect(used.date).toContain('Instrument Serif');
  expect(used.figure).toContain('JetBrains Mono Variable');
  expect(elsewhere).toEqual([]);
});
