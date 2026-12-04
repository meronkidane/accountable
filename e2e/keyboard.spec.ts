// A11Y-2, A11Y-7, criterion 8: everything with the keyboard alone, with focus always visible.
import { api, expect, test } from './fixtures';
import { focusIsVisible, tabTo } from './helpers/keys';
import { screens, settled } from './screens';

test('add, edit and delete an organization with the keyboard', async ({ page }) => {
  await page.goto('/organizations');
  await settled(page);
  await tabTo(page, page.getByRole('button', { name: 'New organization' }));
  expect(await focusIsVisible(page)).toBe(true);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'New organization' });
  await tabTo(page, dialog.getByRole('textbox', { name: /^Name/ }));
  await page.keyboard.type('Keyway Studios');
  await tabTo(page, dialog.getByRole('button', { name: 'Add organization' }));
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();

  await tabTo(page, page.getByRole('searchbox', { name: 'Search organizations' }));
  await page.keyboard.type('Keyway');
  const edit = page.getByRole('button', { name: 'Edit Keyway Studios' });
  await expect(edit).toBeVisible();
  await tabTo(page, edit);
  await page.keyboard.press('Enter');
  const editDialog = page.getByRole('dialog', { name: 'Edit organization' });
  await tabTo(page, editDialog.getByRole('textbox', { name: /^Name/ }));
  await page.keyboard.press('End');
  await page.keyboard.type(' Ltd');
  await tabTo(page, editDialog.getByRole('button', { name: 'Save changes' }));
  await page.keyboard.press('Enter');
  const del = page.getByRole('button', { name: 'Delete Keyway Studios Ltd' });
  await expect(del).toBeVisible();
  await tabTo(page, del, { back: true });
  await page.keyboard.press('Enter');
  const confirm = page.getByRole('alertdialog');
  await tabTo(page, confirm.getByRole('button', { name: 'Delete organization' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Nothing matches')).toBeVisible();
});

test('log an activity, and mark a follow-up done, with the keyboard', async ({ page }) => {
  const { today } = await api<{ today: string }>(page, '/api/health');
  const deal = (await api<{ items: { id: number }[] }>(page, '/api/deals?filter=open&page_size=1')).items[0];
  await page.goto(`/deals/${deal.id}`);
  await settled(page);
  const form = page.getByRole('form', { name: 'Log an activity' });
  await tabTo(page, form.getByRole('radio', { name: 'Note' }));
  await page.keyboard.press('ArrowRight');
  await expect(form.getByRole('radio', { name: 'Call' })).toBeChecked();
  await tabTo(page, form.getByRole('textbox', { name: /Description/ }));
  await page.keyboard.type('Keyboard call about renewal');
  await tabTo(page, form.getByLabel('Follow-up date'));
  const [y, m, d] = today.split('-');
  await page.keyboard.type(`${m}${d}${y}`);
  await tabTo(page, form.getByRole('button', { name: 'Log call' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').first()).toContainText('Keyboard call about renewal');

  await tabTo(page, page.getByRole('link', { name: 'Dashboard' }), { back: true, max: 200 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeFocused();
  const box = page.getByRole('checkbox', { name: 'Mark done: Keyboard call about renewal' });
  await expect(box).toBeAttached();
  await tabTo(page, box, { max: 120 });
  expect(await focusIsVisible(page)).toBe(true);
  await page.keyboard.press('Space');
  await expect(page.getByRole('region', { name: 'Follow-ups' }).getByText('Keyboard call about renewal')).toHaveCount(0);
});

test('after moving to another page, focus is on its title', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  for (const name of ['Pipeline', 'Deals', 'Contacts', 'Organizations', 'Dashboard']) {
    await tabTo(page, page.getByRole('link', { name, exact: true }), { back: true, max: 120 });
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name })).toBeFocused();
  }
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 640 }]) {
  test(`at ${viewport.width} pixels, every focused element is in view and shows its focus`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const s of await screens(page)) {
      await page.goto(s.path);
      await settled(page);
      await page.locator('body').focus();
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press('Tab');
        let focused = page.locator(':focus');
        if ((await focused.count()) === 0) continue;
        const hiddenInput = await focused.evaluate((e) => e.matches('label input[type=checkbox], label input[type=radio]'));
        if (hiddenInput) focused = focused.locator('xpath=ancestor::label');
        await expect(focused, `${s.path}, tab ${i + 1}`).toBeInViewport();
        expect(await focusIsVisible(page), `${s.path}, tab ${i + 1}: ${await page.locator(':focus').evaluate((e) => e.outerHTML.slice(0, 120))}`).toBe(true);
      }
    }
  });
}
