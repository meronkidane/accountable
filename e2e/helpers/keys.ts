import { expect, type Locator, type Page } from '@playwright/test';

/** Presses Tab (or Shift+Tab) until the target has focus. */
export async function tabTo(page: Page, target: Locator, { back = false, max = 80 } = {}) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement || el.contains(document.activeElement)).catch(() => false)) return;
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  await expect(target, 'reached with the Tab key').toBeFocused();
}

/** The focused element shows a focus ring: an outline or a ring shadow on it or on its visible box. */
export async function focusIsVisible(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return false;
    const shows = (node: Element) => {
      const s = getComputedStyle(node);
      return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow !== 'none' && s.boxShadow !== '');
    };
    if (shows(el)) return true;
    // Search fields draw the ring around the whole field, on a wrapper (focus-within).
    for (let up = el.parentElement, n = 0; up && n < 2; up = up.parentElement, n++) if (shows(up)) return true;
    // React Aria checkboxes and radios draw the ring on the box next to the hidden input.
    const label = el.closest('label');
    return !!label && [...label.querySelectorAll('span')].some(shows);
  });
}
