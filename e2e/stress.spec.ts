import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  AUTH_STORAGE_KEY,
  card,
  column,
  fillToLimits,
  middleOf,
  moveSaved,
  touchHoldAndDrag,
  touchSwipe,
} from "./helpers";

test.beforeAll(fillToLimits);

test.describe.configure({ timeout: 120_000 });

// The project owner's limit for dragging at this size. They accepted 241ms in place
// of the plan's first target of 100ms, so that cards can slide apart during a drag.
const DRAG_LIMIT_MS = 250;

// Smooth enough on a phone: no task long enough to stall a swipe or a drag noticeably. Set from
// measuring this machine slowed fourfold; see the test's own report for the readings.
const PHONE_LIMIT_MS = 300;

function median(readings: number[]) {
  return [...readings].sort((a, b) => a - b)[Math.floor(readings.length / 2)];
}

/**
 * Times reading an API address from inside the signed-in page, as the app does, with the
 * token the page holds. Returns each reading in milliseconds.
 */
function timeApiReads(page: Page, address: string, count = 5) {
  return page.evaluate(
    async ([address, count, storageKey]) => {
      const token = JSON.parse(localStorage.getItem(storageKey) ?? "{}").access_token;
      const times: number[] = [];
      for (let reading = 0; reading < count; reading += 1) {
        const start = performance.now();
        const reply = await fetch(address, { headers: { Authorization: `Bearer ${token}` } });
        if (!reply.ok) throw new Error(`${address} answered ${reply.status}`);
        await reply.json();
        times.push(performance.now() - start);
      }
      return times;
    },
    [address, count, AUTH_STORAGE_KEY] as const,
  );
}

test("the dashboard's data arrives in under 200ms", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("revenue-this-month")).toBeVisible();
  const readings = await timeApiReads(page, "/api/dashboard");
  console.log(`Dashboard data: ${median(readings).toFixed(1)}ms`);
  expect(median(readings)).toBeLessThan(200);
});

test("the top bar's search replies in under 200ms", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("combobox", { name: "Search" })).toBeVisible();
  // A letter in every name, so each group is full and every name is read.
  const readings = await timeApiReads(page, "/api/search?q=o");
  console.log(`Top bar search: ${median(readings).toFixed(1)}ms`);
  expect(median(readings)).toBeLessThan(200);
});

for (const [name, path] of [
  ["Organizations", "/organizations"],
  ["Contacts", "/contacts"],
  ["Deals", "/deals"],
]) {
  test(`${name} opens in under a second`, async ({ page }) => {
    const readings: number[] = [];
    for (let reading = 0; reading < 5; reading += 1) {
      await page.goto("/pipeline");
      await expect(page.locator("[data-deal]").first()).toBeVisible();
      const start = Date.now();
      await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name }).click();
      await expect(page.locator("tbody tr").first()).toBeVisible();
      readings.push(Date.now() - start);
    }
    console.log(`${path}: ${median(readings)}ms`);
    expect(median(readings)).toBeLessThan(1000);
  });
}

/** Times a keystroke in the list's search box until the rows, or the compact list's items, change. */
async function keystrokeTime(page: Page, text: string, rows = "tbody") {
  return page.evaluate(
    async ([value, rows]) => {
      const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      const before = document.querySelector(rows)?.textContent;
      const start = performance.now();
      setValue.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      while (document.querySelector(rows)?.textContent === before) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (performance.now() - start > 2000) break;
      }
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return performance.now() - start;
    },
    [text, rows] as const,
  );
}

test("a search keystroke updates within 100ms", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const readings: number[] = [];
  for (const text of ["7", "71", "712", "71", "7"]) readings.push(await keystrokeTime(page, text));
  console.log(`Search keystroke: ${median(readings).toFixed(1)}ms`);
  expect(median(readings)).toBeLessThan(100);
});

test("typing at full speed loses no characters", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const search = page.getByRole("searchbox");
  const text = "contact 0712";
  await search.pressSequentially(text, { delay: 0 });
  await expect(search).toHaveValue(text);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page).toHaveURL(/q=contact/);
});

test(`dragging a card, including into a long Won column, has no task over ${DRAG_LIMIT_MS}ms`, async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.locator("[data-deal]").first()).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { tasks: number[] }).tasks = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) (window as unknown as { tasks: number[] }).tasks.push(entry.duration);
    }).observe({ entryTypes: ["longtask"] });
  });

  const worst: number[] = [];
  for (let drag = 0; drag < 5; drag += 1) {
    const moving = column(page, "new").locator("[data-deal]").first();
    const name = (await moving.getAttribute("data-deal"))!;
    const before = await column(page, "won").locator("[data-deal]").count();
    const start = (await card(page, name).boundingBox())!;
    const won = (await column(page, "won").boundingBox())!;

    const saved = moveSaved(page);
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(start.x + 110, start.y + 80, { steps: 4 });
    await page.mouse.move(won.x + 110, won.y + 400, { steps: 30 });
    await page.mouse.move(won.x + 110, won.y + 420, { steps: 8 });
    await page.mouse.up();

    // The card has to really move, or a drag that never started would measure as fast.
    await expect(column(page, "won").locator("[data-deal]")).toHaveCount(before + 1);
    await saved;

    const tasks = await page.evaluate(() => (window as unknown as { tasks: number[] }).tasks.splice(0));
    worst.push(Math.max(0, ...tasks));
  }
  console.log(`Worst task in each drag: ${worst.map((value) => Math.round(value)).join(", ")}ms`);
  expect(median(worst)).toBeLessThan(DRAG_LIMIT_MS);
});

/** Starts collecting the page's long tasks, read back with longTasks. */
function watchLongTasks(page: Page) {
  return page.evaluate(() => {
    (window as unknown as { tasks: number[] }).tasks = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) (window as unknown as { tasks: number[] }).tasks.push(entry.duration);
    }).observe({ entryTypes: ["longtask"] });
  });
}

async function worstLongTask(page: Page) {
  const tasks = await page.evaluate(() => (window as unknown as { tasks: number[] }).tasks.splice(0));
  return Math.max(0, ...tasks);
}

test.describe("on a phone, with the CPU slowed fourfold (Q1)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  // A phone's processor, roughly: Chrome runs the page's scripts four times slower.
  test.beforeEach(async ({ page }) => {
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  });

  test("a list opens in under 2 seconds", async ({ page }) => {
    const readings: number[] = [];
    for (let reading = 0; reading < 3; reading += 1) {
      await page.goto("/pipeline");
      await expect(page.locator("[data-deal]").first()).toBeVisible();
      const start = Date.now();
      await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Contacts" }).tap();
      await expect(page.getByRole("list", { name: "Contacts" }).getByRole("listitem").first()).toBeVisible();
      readings.push(Date.now() - start);
    }
    console.log(`Phone list: ${median(readings)}ms`);
    expect(median(readings)).toBeLessThan(2000);
  });

  test("a search keystroke updates the list within 200ms", async ({ page }) => {
    await page.goto("/contacts");
    await expect(page.getByRole("list", { name: "Contacts" }).getByRole("listitem").first()).toBeVisible();
    const readings: number[] = [];
    for (const text of ["7", "71", "712", "71", "7"]) {
      readings.push(await keystrokeTime(page, text, 'ul[aria-label="contacts"]'));
    }
    console.log(`Phone search keystroke: ${median(readings).toFixed(1)}ms`);
    expect(median(readings)).toBeLessThan(200);
  });

  test("swiping the board and a touch drag stay smooth at 500 deals", async ({ page }) => {
    await page.goto("/pipeline");
    await expect(page.locator("[data-deal]").first()).toBeVisible();
    const board = page.getByTestId("board");
    await watchLongTasks(page);

    const swipes: number[] = [];
    for (let swipe = 0; swipe < 3; swipe += 1) {
      const middle = await middleOf(board);
      await touchSwipe(page, middle, { x: middle.x - 250, y: middle.y });
      await page.waitForTimeout(400);
      swipes.push(await worstLongTask(page));
    }
    await board.evaluate((element) => element.scrollTo({ left: 0, behavior: "instant" }));

    const drags: number[] = [];
    for (let drag = 0; drag < 3; drag += 1) {
      const moving = column(page, "new").locator("[data-deal-id]").first();
      const from = await middleOf(moving);
      const saved = moveSaved(page);
      await touchHoldAndDrag(page, from, { x: from.x, y: from.y + 200 }, { endHoldMs: 100 });
      await saved;
      drags.push(await worstLongTask(page));
    }
    console.log(
      `Phone: worst task in each swipe ${swipes.map(Math.round).join(", ")}ms, each drag ${drags.map(Math.round).join(", ")}ms`,
    );
    expect(median(swipes)).toBeLessThan(PHONE_LIMIT_MS);
    expect(median(drags)).toBeLessThan(PHONE_LIMIT_MS);
  });
});
