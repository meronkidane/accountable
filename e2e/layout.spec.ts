// 3.6: at 1,440 by 900, the headline figures and the top of the follow-ups are in view without scrolling.
import { expect, test } from './fixtures';

test.use({ viewport: { width: 1440, height: 900 } });

test('headline figures and the first follow-ups are in view', async ({ page }) => {
  await page.goto('/');
  const tiles = page.locator('dl[aria-label="Headline figures"] > div');
  await expect(tiles).toHaveCount(4);
  for (let i = 0; i < 4; i++) await expect(tiles.nth(i)).toBeInViewport({ ratio: 1 });
  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  await expect(followUps.getByRole('heading', { name: 'Follow-ups' })).toBeInViewport();
  const rows = followUps.getByRole('listitem');
  for (let i = 0; i < 3; i++) await expect(rows.nth(i)).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
