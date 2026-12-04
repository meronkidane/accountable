// A11Y-6: at 320 by 640, nothing scrolls sideways except inside the tables and the board.
import { expect, test } from './fixtures';
import { screens, settled } from './screens';

test.use({ viewport: { width: 320, height: 640 } });

test('no screen scrolls sideways', async ({ page, checkA11y }) => {
  for (const s of await screens(page)) {
    await page.goto(s.path);
    await settled(page);
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      if (doc.scrollWidth <= doc.clientWidth) return [];
      // Name what sticks out, outside the places allowed to scroll.
      return [...document.querySelectorAll<HTMLElement>('main *, header *')]
        .filter((el) => el.getBoundingClientRect().right > doc.clientWidth + 1)
        .filter((el) => !el.closest('[data-scrolls], table, [data-testid="board"]'))
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${el.className.toString().slice(0, 60)} (${Math.round(el.getBoundingClientRect().right)})`);
    });
    expect(overflow, `${s.path} at 320 pixels`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), s.path).toBeLessThanOrEqual(320);
  }
  for (const path of ['/', '/deals', '/pipeline']) {
    await page.goto(path);
    await settled(page);
    await checkA11y();
  }
});

test('follow-ups come before the charts, and the Menu button opens the navigation', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  const follow = await page.getByRole('region', { name: 'Follow-ups' }).boundingBox();
  const won = await page.getByRole('region', { name: 'Won by month' }).boundingBox();
  expect(follow!.y).toBeLessThan(won!.y);
  await expect(page.getByRole('link', { name: 'Contacts' })).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('link', { name: 'Contacts' }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible();
});

test('with wider text spacing (WCAG 1.4.12), no text is cut off', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const s of await screens(page)) {
    await page.goto(s.path);
    await settled(page);
    await page.addStyleTag({
      content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }',
    });
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('main *, header *')]
        .filter((el) => {
          const s = getComputedStyle(el);
          const clips = ['hidden', 'clip'].includes(s.overflowX) || ['hidden', 'clip'].includes(s.overflowY);
          if (!clips || !el.innerText?.trim() || el.closest('.sr-only, svg')) return false;
          const box = el.getBoundingClientRect();
          if (box.width <= 2 || box.height <= 2) return false; // visually hidden on purpose
          return el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2;
        })
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${el.className.toString().slice(0, 60)}: ${el.innerText.slice(0, 40)}`),
    );
    expect(cut, `${s.path} with wider text spacing`).toEqual([]);
  }
});
