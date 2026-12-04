import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addLinkedDeal, card, column, isoDay, resetToSampleData } from "./helpers";

test.beforeAll(resetToSampleData);

const PAGE_LIGHT = "rgb(240, 244, 245)";
const PAGE_DARK = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";
const SEA_MIST = "rgb(205, 216, 219)";
const MIDNIGHT = "rgb(7, 59, 76)";
const LATE_TINT_DARK = "rgb(58, 20, 33)";

function toDark(page: Page) {
  return page.getByRole("button", { name: "Switch to dark mode" });
}

function toLight(page: Page) {
  return page.getByRole("button", { name: "Switch to light mode" });
}

async function expectDark(page: Page) {
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(toLight(page)).toBeVisible();
}

async function expectLight(page: Page) {
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  await expect(toDark(page)).toBeVisible();
}

/** Dark mode, remembered as if chosen earlier in this browser. */
async function rememberDark(page: Page) {
  await page.addInitScript(() => localStorage.setItem("accountable-mode", "dark"));
}

test("a new browser opens in light mode", async ({ page }) => {
  await page.goto("/");
  await expectLight(page);
  await expect(page.locator("body")).toHaveCSS("background-color", PAGE_LIGHT);
});

test("the toggle switches to dark mode and the choice is remembered", async ({ page, context }) => {
  await page.goto("/");
  await toDark(page).click();
  await expectDark(page);
  await expect(page.locator("body")).toHaveCSS("background-color", PAGE_DARK);
  await expect(page.locator("header")).toHaveCSS("background-color", BLACK);

  await page.reload();
  await expectDark(page);

  const another = await context.newPage();
  await another.goto("/pipeline");
  await expectDark(another);

  await toLight(another).click();
  await expectLight(another);
  await another.reload();
  await expectLight(another);
});

test("the toggle is on every page, the not-found page included, and works from each", async ({ page, request }) => {
  const { deal, contact, organization } = await addLinkedDeal(request, "Toggled");
  const paths = [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    `/organizations/${organization.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
    "/pipeline",
    "/no-such-page",
  ];
  for (const path of paths) {
    await page.goto(path);
    await toDark(page).click();
    await expectDark(page);
    await toLight(page).click();
    await expectLight(page);
  }
});

test("a dark page is already dark before the app's script runs, so it never flashes light", async ({ page }) => {
  await rememberDark(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/src/main.tsx*", async (route) => {
    await held;
    await route.continue();
  });

  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("body")).toHaveCSS("background-color", PAGE_DARK);
  await expect(page.locator("#root")).toBeEmpty();

  release();
  await expectDark(page);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
});

test("dialogs, messages, charts, chips and the board all follow dark mode", async ({ page, request }) => {
  const { organization } = await addLinkedDeal(request, "Late in the dark", { close_date: isoDay(-2) });
  await rememberDark(page);

  await page.goto("/");
  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(sections.getByRole("link", { name: "Dashboard" })).toHaveCSS("color", MIDNIGHT);
  await expect(page.locator(".recharts-line-curve").first()).toHaveCSS("stroke", SEA_MIST);

  await page.goto("/pipeline");
  const heads = (stage: string) => column(page, stage).locator("> div").first();
  await expect(heads("won")).toHaveCSS("background-color", SEA_MIST);
  await expect(heads("won")).toHaveCSS("color", MIDNIGHT);
  await expect(heads("new")).toHaveCSS("color", MIDNIGHT);
  await expect(card(page, "Late in the dark")).toHaveCSS("background-color", LATE_TINT_DARK);

  await page.goto("/deals");
  const wonChip = page.locator("tbody").getByText("Won", { exact: true }).first();
  await expect(wonChip).toHaveCSS("background-color", SEA_MIST);
  await expect(wonChip).toHaveCSS("color", MIDNIGHT);
  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("background-color", BLACK);
  await page.keyboard.press("Escape");

  await page.goto(`/organizations/${organization.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toHaveCSS("background-color", BLACK);
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save organization" }).click();
  const message = page.locator("[data-sonner-toast]").filter({ hasText: "Organization saved." });
  await expect(message).toHaveCSS("background-color", BLACK);
  await expect(message).toHaveCSS("color", SEA_MIST);
});

test("when the browser refuses storage, the app opens light and the toggle still works", async ({ page }) => {
  await page.addInitScript(() => {
    for (const method of ["getItem", "setItem"] as const) {
      Storage.prototype[method] = () => {
        throw new DOMException("The user denied access to storage", "SecurityError");
      };
    }
  });
  await page.goto("/");
  await expectLight(page);

  await toDark(page).click();
  await expectDark(page);

  await page.reload();
  await expectLight(page);
});

test("the toggle can be reached with Tab, shows a focus ring and switches with Enter", async ({ page }) => {
  await page.goto("/");
  await expect(toDark(page)).toBeVisible();
  for (let press = 0; press < 10; press += 1) {
    await page.keyboard.press("Tab");
    if (await toDark(page).evaluate((button) => button === document.activeElement)) break;
  }
  await expect(toDark(page)).toBeFocused();
  await expect(toDark(page)).toHaveCSS("outline-style", "solid");

  await page.keyboard.press("Enter");
  await expectDark(page);
});
