// Drags in small pointer steps, so dnd-kit's movement threshold is always crossed.
import type { Locator, Page } from '@playwright/test';

export async function drag(page: Page, from: Locator, to: Locator, where: 'top' | 'center' | 'bottom' = 'center') {
  // A dialog that is still fading out covers the board.
  await page.locator('[data-exiting]').waitFor({ state: 'detached' }).catch(() => {});
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error('Nothing to drag from or to');
  const startX = a.x + a.width / 2;
  const startY = a.y + Math.min(20, a.height / 2);
  const endX = b.x + b.width / 2;
  const endY = where === 'top' ? b.y + 6 : where === 'bottom' ? b.y + b.height - 6 : b.y + b.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  for (let i = 1; i <= 4; i++) await page.mouse.move(startX, startY + i * 3);
  const steps = 20;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(startX + ((endX - startX) * i) / steps, startY + ((endY - startY) * i) / steps);
  }
  await page.mouse.move(endX, endY);
  await page.waitForTimeout(80);
  await page.mouse.up();
}
