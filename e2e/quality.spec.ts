import type { APIRequestContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  WORKER_PERSON,
  addActivity,
  addLinkedDeal,
  card,
  column,
  dropAtEnd,
  isoDay,
  moveSaved,
  resetToSampleData,
} from "./helpers";

test.beforeAll(resetToSampleData);

const SECTIONS = ["/", "/organizations", "/contacts", "/deals", "/pipeline"];
const SIZES = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
];

async function recordPaths(request: APIRequestContext) {
  const get = async (route: string) => (await (await request.get(`/api${route}`)).json())[0].id;
  return [
    `/organizations/${await get("/organizations")}`,
    `/contacts/${await get("/contacts")}`,
    `/deals/${await get("/deals")}`,
  ];
}

for (const size of SIZES) {
  test(`no screen scrolls sideways at ${size.width} by ${size.height}`, async ({ page, request }) => {
    await page.setViewportSize(size);
    for (const path of [...SECTIONS, ...(await recordPaths(request))]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}

const MODES = ["light", "dark"] as const;

/** Dark mode is remembered as if chosen earlier in this browser. Light is the default. */
async function useMode(page: Page, mode: (typeof MODES)[number]) {
  if (mode === "dark") await page.addInitScript(() => localStorage.setItem("accountable-mode", "dark"));
}

async function tabThrough(page: Page, presses: number, key = "Tab") {
  const reached = new Set<string>();
  for (let press = 0; press < presses; press += 1) {
    await page.keyboard.press(key);
    const focused = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      return {
        name: `${element.tagName} ${element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 30)}`,
        ring: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2,
      };
    });
    if (!focused) continue;
    expect(focused.ring, `No focus ring on ${focused.name}`).toBe(true);
    reached.add(focused.name);
  }
  return reached;
}

for (const mode of MODES) {
  // Also in WebKit at laptop size. The phones and tablets watch the console in layouts.spec.ts and touch.spec.ts.
  test(`@devices a walk through every screen and main action logs no console errors in ${mode} mode`, async ({
    page,
    request,
    hasTouch,
  }) => {
    test.skip(hasTouch, "The touch projects walk every screen in layouts.spec.ts and touch.spec.ts");
    await useMode(page, mode);
    const walked = `Walked ${mode}`;
    const { deal, contact, organization } = await addLinkedDeal(request, walked);
    for (const path of SECTIONS) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }
    for (const path of [`/organizations/${organization.id}`, `/contacts/${contact.id}`, `/deals/${deal.id}`]) {
      await page.goto(path);
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await expect(page.getByRole("alertdialog")).toContainText("This can't be undone.");
      await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    }
    await page.goto(`/deals/${deal.id}`);
    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByRole("dialog").getByLabel("Description").fill("Walked through it");
    await page.getByRole("dialog").getByRole("button", { name: "Save activity" }).click();
    await expect(page.getByTestId("timeline-entry").first()).toContainText("Walked through it");

    await page.goto("/pipeline");
    await expect(card(page, walked)).toBeVisible();
    const saved = moveSaved(page);
    await dropAtEnd(page, walked, "lost");
    await expect(column(page, "lost").locator(`[data-deal="${walked}"]`)).toBeVisible();
    await saved;
  });

  test(`every control can be reached by Tab and shows a focus ring in ${mode} mode`, async ({ page }) => {
    await useMode(page, mode);
    await page.goto("/organizations");
    await expect(page.locator("tbody tr").first()).toBeVisible();
    // The top bar's search box and account menu come before the page's own controls.
    const table = await tabThrough(page, 21);
    for (const name of [
      "A Dashboard",
      "A Deals",
      "BUTTON Account menu",
      "BUTTON Add organization",
      "INPUT Search organizations",
      "BUTTON Name",
    ]) {
      expect([...table], name).toContain(name);
    }
    expect([...table].some((name) => name.startsWith("BUTTON Edit "))).toBe(true);
    expect([...table].some((name) => name.startsWith("BUTTON Delete "))).toBe(true);

    await page.goto("/");
    await expect(page.getByTestId("follow-up").first()).toBeVisible();
    const dashboard = await tabThrough(page, 18);
    expect([...dashboard].some((name) => name.startsWith("INPUT Mark "))).toBe(true);
    expect([...dashboard]).toContain("A Open the pipeline");

    await page.goto("/pipeline");
    await expect(page.locator("[data-deal]").first()).toBeVisible();
    const board = await tabThrough(page, 12);
    expect([...board].some((name) => name.startsWith("BUTTON Add deal to "))).toBe(true);
    expect([...board].some((name) => name.startsWith("A $"))).toBe(true);
  });
}

test.describe("the sign-in screen", () => {
  test.use({ signedIn: false });

  for (const mode of MODES) {
    test(`logs no console errors and can be used by keyboard, with a focus ring, in ${mode} mode`, async ({ page }) => {
      await useMode(page, mode);
      await page.goto("/deals");
      await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      const controls = [
        page.getByLabel("Email"),
        page.getByLabel("Password"),
        page.getByRole("button", { name: "Sign in" }),
      ];
      for (const control of controls) {
        await page.keyboard.press("Tab");
        await expect(control).toBeFocused();
        await expect(control).toHaveCSS("outline-style", "solid");
      }

      await controls[0].focus();
      await page.keyboard.type(WORKER_PERSON.email);
      await page.keyboard.press("Tab");
      await page.keyboard.type(WORKER_PERSON.password);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
      await page.waitForLoadState("networkidle");
    });
  }
});

/** Opens the dashboard from another screen and records the revenue line on every frame while it mounts. */
async function lineFrames(page: Page) {
  await page.goto("/deals");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const frames = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        const start = performance.now();
        const sample = () => {
          const line = document.querySelector(".recharts-line-curve");
          if (line) seen.add(line.getAttribute("stroke-dasharray") ?? "none");
          if (performance.now() - start < 2500) requestAnimationFrame(sample);
          else resolve([...seen]);
        };
        requestAnimationFrame(sample);
      }),
  );
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
  return frames;
}

test.describe("in the compact layout, by keyboard @devices", () => {
  test.beforeEach(({ page, hasTouch, browserName }) => {
    test.skip(hasTouch, "Tab needs a keyboard; the touch projects have the touch tests");
    // Safari, and so WebKit, moves Tab between form fields only unless the person turns on its setting.
    test.skip(browserName === "webkit", "WebKit's Tab skips links and buttons by default");
    return page.setViewportSize({ width: 390, height: 844 });
  });

  test("the bottom bar, the More menus and the card's menu are reached by Tab, with a focus ring (Q2, Q3)", async ({
    page,
    request,
  }) => {
    await page.goto("/organizations");
    await expect(page.getByRole("list", { name: "Organizations" }).getByRole("listitem").first()).toBeVisible();
    const list = await tabThrough(page, 12);
    for (const name of ["BUTTON Search", "BUTTON Account menu"]) expect([...list], name).toContain(name);
    expect([...list].some((name) => name.startsWith("BUTTON More for "))).toBe(true);
    expect([...list].some((name) => name.startsWith("BUTTON Sort by "))).toBe(true);

    // A More menu opens and works from the keyboard.
    const more = page.getByRole("button", { name: /^More for / }).first();
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "Edit" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(more).toBeFocused();

    // The bottom bar comes last on the page, so it's reached backwards from the start.
    await page.reload();
    await expect(page.getByRole("button", { name: /^More for / }).first()).toBeVisible();
    const bar = await tabThrough(page, 5, "Shift+Tab");
    for (const name of ["A Dashboard", "A Organizations", "A Contacts", "A Deals", "A Pipeline"]) {
      expect([...bar], name).toContain(name);
    }

    const { id } = (await (await request.get("/api/contacts")).json())[0];
    await page.goto(`/contacts/${id}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const recordPage = await tabThrough(page, 12);
    expect([...recordPage].some((name) => name.startsWith("BUTTON More for "))).toBe(true);

    await page.goto("/pipeline");
    await expect(page.locator("[data-deal]").first()).toBeVisible();
    const board = await tabThrough(page, 20);
    expect([...board]).toContain("BUTTON Move deal");
    const menu = page.getByRole("button", { name: "Move deal" }).first();
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
  });
});

test("the revenue line draws in on load", async ({ page }) => {
  expect((await lineFrames(page)).length).toBeGreaterThan(1);
});

test("with reduced motion set, nothing animates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect((await lineFrames(page)).length).toBe(1);

  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const running = await page.evaluate(
    () => document.getAnimations().filter((item) => item.playState === "running").length,
  );
  expect(running).toBe(0);
});

test("after the browser reports offline, a drag and a follow-up tick still save", async ({ page, request }) => {
  const { deal } = await addLinkedDeal(request, "Offline drag");
  await addActivity(request, { deal_id: deal.id, description: "Offline tick", follow_up_date: isoDay(-200) });

  await page.goto("/pipeline");
  await expect(card(page, "Offline drag")).toBeVisible();
  // Only the browser's report changes: the backend is still there on this computer,
  // and that's exactly what TanStack Query would otherwise wrongly pause for.
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));

  await dropAtEnd(page, "Offline drag", "qualified");
  await expect(column(page, "qualified").locator('[data-deal="Offline drag"]')).toBeVisible();
  await expect.poll(async () => (await (await request.get(`/api/deals/${deal.id}`)).json()).stage).toBe("qualified");

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
  await page.getByTestId("follow-up").filter({ hasText: "Offline tick" }).getByRole("checkbox").click();
  await expect
    .poll(async () => {
      const timeline = await (await request.get(`/api/deals/${deal.id}/timeline`)).json();
      return timeline.entries.find((entry: { description: string }) => entry.description === "Offline tick")
        .follow_up_done;
    })
    .toBe(true);
});

test("the run uses the installed Chrome", async ({ page, browser, browserName }) => {
  expect(browserName).toBe("chromium");
  await page.goto("/");
  const brands = await page.evaluate(() =>
    (navigator as Navigator & { userAgentData: { brands: { brand: string }[] } }).userAgentData.brands.map(
      (item) => item.brand,
    ),
  );
  expect(brands).toContain("Google Chrome");
  expect(browser.version()).toMatch(/^\d+\./);
});

test.describe("a tab left open past midnight", () => {
  const PAST_MIDNIGHT = "03:00";

  function shownDate(offsetDays: number) {
    const day = new Date();
    day.setDate(day.getDate() + offsetDays);
    return day.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  /** Only the browser's clock moves, so the backend stays on today, as it does before midnight. */
  async function openBeforeMidnight(page: Page, path: string) {
    const tonight = new Date();
    tonight.setHours(23, 58, 0, 0);
    await page.clock.install({ time: tonight });
    await page.goto(path);
    await expect(page.getByRole("banner")).toContainText(shownDate(0));
  }

  test("the top bar and a pipeline card move on by themselves", async ({ page, request }) => {
    await addLinkedDeal(request, "Due on the board", { close_date: isoDay() });
    await openBeforeMidnight(page, "/pipeline");
    await expect(card(page, "Due on the board")).toBeVisible();
    await expect(card(page, "Due on the board").getByText("Late")).toHaveCount(0);

    await page.clock.fastForward(PAST_MIDNIGHT);

    await expect(page.getByRole("banner")).toContainText(shownDate(1));
    await expect(card(page, "Due on the board").getByText("Late")).toBeVisible();
  });

  test("the deals table moves on by itself", async ({ page, request }) => {
    await addLinkedDeal(request, "Due in the table", { close_date: isoDay() });
    await openBeforeMidnight(page, "/deals?q=Due%20in%20the%20table");
    const row = page.getByRole("row", { name: /Due in the table/ });
    await expect(row).toBeVisible();
    await expect(row.getByText("Late")).toHaveCount(0);

    await page.clock.fastForward(PAST_MIDNIGHT);

    await expect(row.getByText("Late")).toBeVisible();
  });

  test("a deal's page and its timeline move on by themselves", async ({ page, request }) => {
    const { deal } = await addLinkedDeal(request, "Due on its page", { close_date: isoDay() });
    await addActivity(request, { deal_id: deal.id, description: "Ring them back", follow_up_date: isoDay() });
    await openBeforeMidnight(page, `/deals/${deal.id}`);
    await expect(page.getByText("Ring them back")).toBeVisible();
    await expect(page.getByText("Late", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Overdue", { exact: true })).toHaveCount(0);

    await page.clock.fastForward(PAST_MIDNIGHT);

    await expect(page.getByText("Late", { exact: true })).toBeVisible();
    await expect(page.getByText("Overdue", { exact: true })).toBeVisible();
  });

  test("the dashboard reads its figures again", async ({ page }) => {
    await openBeforeMidnight(page, "/");
    await expect(page.getByTestId("summary")).toBeVisible();

    const reading = page.waitForRequest((sent) => new URL(sent.url()).pathname === "/api/dashboard");
    await page.clock.fastForward(PAST_MIDNIGHT);

    await reading;
  });

  test("a laptop waking the next morning catches up when its window is used", async ({ page, request }) => {
    await addLinkedDeal(request, "Due before the laptop slept", { close_date: isoDay() });
    await openBeforeMidnight(page, "/pipeline");
    await expect(card(page, "Due before the laptop slept")).toBeVisible();

    // The clock jumps and no timer runs, which is what sleeping looks like to the page.
    const morning = new Date();
    morning.setDate(morning.getDate() + 1);
    morning.setHours(8, 0, 0, 0);
    await page.clock.setSystemTime(morning);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));

    await expect(page.getByRole("banner")).toContainText(shownDate(1));
    await expect(card(page, "Due before the laptop slept").getByText("Late")).toBeVisible();
  });
});
