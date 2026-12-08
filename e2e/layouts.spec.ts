import type { APIRequestContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { API, expectNoSidewaysScroll, expectTapTargets, resetToSampleData } from "./helpers";

/*
 * Every screen at every size in Q6, in light and dark mode. The device projects visit them
 * at their own size and with touch. main and laptop-webkit, with a mouse, go through every
 * size in Q6 in turn.
 */
test.beforeAll(resetToSampleData);

const Q6 = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
];

type Ids = { organization: number; contact: number; deal: number };

async function sampleIds(request: APIRequestContext): Promise<Ids> {
  const first = async (route: string) =>
    ((await (await request.get(`${API}/${route}`)).json()) as { id: number }[])[0].id;
  return { organization: await first("organizations"), contact: await first("contacts"), deal: await first("deals") };
}

function screensOf(ids: Ids) {
  return [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    "/pipeline",
    `/organizations/${ids.organization}`,
    `/contacts/${ids.contact}`,
    `/deals/${ids.deal}`,
    "/nowhere",
  ];
}

/** The sizes this project visits: its own with touch, or all of Q6 with a mouse. */
function sizesFor(page: Page, hasTouch: boolean) {
  return hasTouch ? [page.viewportSize()!] : Q6;
}

/** Fails if a panel's content runs out past its edge. */
async function expectNothingOverflowing(page: Page) {
  const over = await page.evaluate(() => {
    const found: string[] = [];
    for (const panel of document.querySelectorAll<HTMLElement>(
      ".panel, [role='dialog'], [role='alertdialog'], [role='menu']",
    )) {
      const box = panel.getBoundingClientRect();
      if (box.width === 0) continue;
      for (const child of panel.querySelectorAll<HTMLElement>("*")) {
        const inner = child.getBoundingClientRect();
        if (inner.width === 0 || getComputedStyle(child).position === "fixed") continue;
        // A scrolling panel's content may run past it: that's what scrolling is for.
        if (child.closest("[class*='overflow-']") !== panel && child.closest("[class*='overflow-']")) continue;
        if (inner.right > box.right + 1 || inner.left < box.left - 1) {
          found.push(
            `${child.tagName.toLowerCase()} "${child.textContent?.trim().slice(0, 30)}" in ${panel.getAttribute("aria-label") ?? panel.className.slice(0, 30)}`,
          );
          break;
        }
      }
    }
    return found;
  });
  expect(over, "Content running out of its panel").toEqual([]);
}

async function check(page: Page, hasTouch: boolean) {
  await expectNoSidewaysScroll(page);
  await expectNothingOverflowing(page);
  if (hasTouch) await expectTapTargets(page);
}

async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0);
}

for (const mode of ["light", "dark"] as const) {
  test.describe(`in ${mode} mode @devices`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem("accountable-mode", value), mode);
    });

    test("every screen fits the window, with nothing too small to tap", async ({ page, request, hasTouch }) => {
      test.setTimeout(180_000);
      const ids = await sampleIds(request);
      for (const size of sizesFor(page, hasTouch)) {
        await page.setViewportSize(size);
        for (const address of screensOf(ids)) {
          await test.step(`${address} at ${size.width} by ${size.height}`, async () => {
            await page.goto(address);
            await settle(page);
            await check(page, hasTouch);
          });
        }
      }
    });

    test("a form, a delete dialog, the menu and search fit the window too", async ({ page, request, hasTouch }) => {
      test.setTimeout(120_000);
      for (const size of sizesFor(page, hasTouch)) {
        await page.setViewportSize(size);
        await test.step(`at ${size.width} by ${size.height}`, async () => {
          await page.goto("/contacts");
          await settle(page);
          await page.getByRole("button", { name: "Add contact" }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
          await check(page, hasTouch);
          // The compact form fills the screen with Save in view (F12). A dialog on a short window scrolls to it.
          const save = page.getByRole("button", { name: "Save contact" });
          if (size.width >= 768) await save.scrollIntoViewIfNeeded();
          await expect(save).toBeInViewport();
          await page.getByRole("button", { name: "Cancel" }).click();

          await page.goto(`/deals/${(await sampleIds(request)).deal}`);
          await settle(page);
          const compact = size.width < 768;
          if (compact) {
            await page
              .getByRole("button", { name: /^More for/ })
              .first()
              .click();
            await page.getByRole("menuitem", { name: "Delete" }).click();
          } else {
            await page.getByRole("button", { name: "Delete", exact: true }).click();
          }
          await expect(page.getByRole("alertdialog")).toBeVisible();
          await check(page, hasTouch);
          await page.getByRole("button", { name: "Cancel" }).click();

          await page.getByRole("button", { name: "Account menu" }).click();
          await expect(page.getByRole("menu")).toBeVisible();
          await check(page, hasTouch);
          await page.keyboard.press("Escape");

          if (compact) await page.getByRole("banner").getByRole("button", { name: "Search" }).click();
          await page.getByRole("combobox", { name: "Search" }).fill("ha");
          await expect(page.getByRole("listbox")).toBeVisible();
          await check(page, hasTouch);
        });
      }
    });
  });
}

test.describe("signed out @devices", () => {
  test.use({ signedIn: false });

  test("the sign-in screen fits the window, and its fields bring up the right keyboard (U12)", async ({
    page,
    hasTouch,
  }) => {
    for (const size of sizesFor(page, hasTouch)) {
      await page.setViewportSize(size);
      await page.goto("/");
      const email = page.getByLabel("Email");
      await expect(email).toBeVisible();
      await check(page, hasTouch);
      await expect(email).toHaveAttribute("type", "email");
      await expect(email).toHaveAttribute("autocapitalize", "off");
      await expect(page.getByRole("button", { name: "Sign in" })).toBeInViewport();
    }
  });
});

test.describe("each layout's own arrangement @devices", () => {
  test("the navigation: a bottom bar in the compact layout, the top bar's sections from medium (N13)", async ({
    page,
  }) => {
    await page.goto("/contacts");
    const sections = page.getByRole("navigation", { name: "Sections" });
    await expect(sections).toHaveCount(1);
    const bar = (await sections.boundingBox())!;
    const { width, height } = page.viewportSize()!;
    if (width < 768) expect(bar.y + bar.height).toBeGreaterThan(height - 90);
    else expect(bar.y).toBeLessThan(70);
    await sections.getByRole("link", { name: "Deals" }).click();
    await expect(page).toHaveURL(/\/deals$/);
  });

  test("the page stops at 1600px wide, in the middle (N3)", async ({ page, hasTouch }) => {
    test.skip(hasTouch, "Only a wide window shows it");
    await page.setViewportSize({ width: 2560, height: 1440 });
    await page.goto("/");
    const header = (await page.getByRole("banner").boundingBox())!;
    expect(header.width).toBeLessThanOrEqual(1600);
    expect(Math.abs(header.x - (2560 - header.x - header.width))).toBeLessThan(2);
  });

  test("the tables: a list in the compact layout, fewer columns in the medium one (T10, T11)", async ({ page }) => {
    await page.goto("/deals");
    await settle(page);
    const { width } = page.viewportSize()!;
    if (width < 768) {
      await expect(page.getByRole("table")).toHaveCount(0);
      await expect(page.getByRole("list", { name: "deals" }).getByRole("listitem").first()).toBeVisible();
      await expect(page.getByRole("button", { name: /^Sort by/ })).toBeVisible();
    } else if (width < 1024) {
      await expect(page.getByRole("columnheader", { name: "Close date" })).toBeVisible();
      await expect(page.getByRole("columnheader", { name: "Probability" })).toBeHidden();
    } else {
      await expect(page.getByRole("columnheader", { name: "Probability" })).toBeVisible();
    }
  });

  test("a record page: one column with Log activity floating at the foot in the compact layout (R7, R8)", async ({
    page,
    request,
  }) => {
    await page.goto(`/contacts/${(await sampleIds(request)).contact}`);
    await settle(page);
    const details = (await page.getByRole("region", { name: "Details" }).boundingBox())!;
    const timeline = (await page.getByRole("region", { name: "Timeline" }).boundingBox())!;
    const log = page.getByRole("button", { name: "Log activity" });
    if (page.viewportSize()!.width < 768) {
      expect(timeline.y).toBeGreaterThan(details.y + details.height);
      await expect(log).toBeInViewport();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(log).toBeInViewport();
      await expect(page.getByRole("button", { name: /^More for/ }).first()).toBeVisible();
    } else {
      await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
    }
  });

  test("the dashboard: Show all follow-ups in the compact layout (H10)", async ({ page }) => {
    test.skip(page.viewportSize()!.width >= 768, "Only the compact layout shows the first 5");
    await page.goto("/");
    await settle(page);
    await expect(page.getByTestId("follow-up").filter({ visible: true })).toHaveCount(5);
    await page.getByRole("button", { name: /^Show all \d+ follow-ups$/ }).click();
    expect(await page.getByTestId("follow-up").filter({ visible: true }).count()).toBeGreaterThan(5);
  });

  test("the board scrolls by itself, never the page (P12, P13)", async ({ page }) => {
    await page.goto("/pipeline");
    await settle(page);
    await expectNoSidewaysScroll(page);
    const board = page.getByTestId("board");
    const scrolls = await board.evaluate((element) => element.scrollWidth > element.clientWidth);
    expect(scrolls).toBe(page.viewportSize()!.width < 1280);
  });
});

test.describe("resizing @devices", () => {
  test("from 2560px to 320px in steps, every screen keeps fitting (criterion 2)", async ({
    page,
    request,
    hasTouch,
  }) => {
    test.skip(hasTouch, "A phone or tablet doesn't resize");
    test.setTimeout(240_000);
    const ids = await sampleIds(request);
    for (const address of screensOf(ids)) {
      await page.goto(address);
      await settle(page);
      for (let width = 2560; width >= 320; width -= 160) {
        await test.step(`${address} at ${width}px`, async () => {
          await page.setViewportSize({ width, height: 900 });
          // The charts measure their panel and redraw on the next frame, as a person would see it.
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
          await expectNoSidewaysScroll(page);
        });
      }
    }
  });

  test("across all three layouts, a filtered, sorted list, a search and a form keep their place (N15, F14)", async ({
    page,
    hasTouch,
  }) => {
    test.skip(hasTouch, "A phone or tablet doesn't resize");
    await page.goto("/contacts?status=lead&sort=email&dir=desc&q=a");
    await settle(page);
    for (const width of [1440, 800, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page).toHaveURL(/status=lead&sort=email&dir=desc&q=a/);
      await expect(page.getByRole("searchbox", { name: "Search contacts" })).toHaveValue("a");
    }

    await page.getByRole("button", { name: "Add contact" }).click();
    await page.getByLabel("Name").fill("Halfway Through");
    for (const width of [800, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByLabel("Name")).toHaveValue("Halfway Through");
      await expect(page.getByRole("button", { name: "Save contact" })).toBeInViewport();
    }
  });
});
