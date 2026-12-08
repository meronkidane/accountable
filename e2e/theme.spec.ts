import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { WORKER_PERSON, addLinkedDeal, card, column, isoDay, newPerson, resetToSampleData, signInAs } from "./helpers";

test.beforeAll(resetToSampleData);

const PAGE_LIGHT = "rgb(240, 244, 245)";
const PAGE_DARK = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";
const SEA_MIST = "rgb(205, 216, 219)";
const MIDNIGHT = "rgb(7, 59, 76)";
const LATE_TINT_DARK = "rgb(58, 20, 33)";
const SEA_GREEN = "rgb(6, 214, 160)";

type ThemeName = "Light" | "Dark" | "System";

function menuButton(page: Page) {
  return page.getByRole("button", { name: "Account menu" });
}

function themeChoice(page: Page, name: ThemeName) {
  return page.getByRole("menuitemradio", { name });
}

async function openMenu(page: Page) {
  await menuButton(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
}

async function closeMenu(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
}

/** Opens the menu, chooses the theme, and closes the menu again. */
async function chooseTheme(page: Page, name: ThemeName) {
  await openMenu(page);
  await themeChoice(page, name).click();
  await expect(themeChoice(page, name)).toHaveAttribute("aria-checked", "true");
  await closeMenu(page);
}

/** The theme the menu marks as current. */
async function expectMarked(page: Page, name: ThemeName) {
  await openMenu(page);
  await expect(themeChoice(page, name)).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("menuitemradio", { checked: true })).toHaveCount(1);
  await closeMenu(page);
}

async function expectDark(page: Page) {
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(page.locator("body")).toHaveCSS("background-color", PAGE_DARK);
}

async function expectLight(page: Page) {
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  await expect(page.locator("body")).toHaveCSS("background-color", PAGE_LIGHT);
}

/** Dark mode, remembered as if chosen earlier in this browser. */
async function rememberDark(page: Page) {
  await page.addInitScript(() => localStorage.setItem("accountable-mode", "dark"));
}

test("a new browser opens on System, which follows a light device", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expectLight(page);
  await expectMarked(page, "System");
});

test("a new browser opens on System, which follows a dark device", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expectDark(page);
  await expectMarked(page, "System");
});

test("System follows the device when it changes while the page is open", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expectLight(page);

  await page.emulateMedia({ colorScheme: "dark" });
  await expectDark(page);
  await page.emulateMedia({ colorScheme: "light" });
  await expectLight(page);

  // Choosing System again after another theme picks the device back up.
  await chooseTheme(page, "Dark");
  await chooseTheme(page, "System");
  await page.emulateMedia({ colorScheme: "dark" });
  await expectDark(page);
});

test("Light and Dark stay put whatever the device says", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await chooseTheme(page, "Light");
  await expectLight(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expectLight(page);

  await chooseTheme(page, "Dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expectDark(page);
  await page.reload();
  await expectDark(page);
});

test("the menu shows who is signed in, and the choice is remembered across reloads and pages", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await openMenu(page);
  await expect(page.getByRole("menu")).toContainText(WORKER_PERSON.email);
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();

  await themeChoice(page, "Dark").click();
  await expectDark(page);
  await expect(themeChoice(page, "Dark")).toHaveCSS("background-color", SEA_GREEN);
  await expect(themeChoice(page, "Dark")).toHaveCSS("color", MIDNIGHT);
  await closeMenu(page);
  await expect(page.locator("header")).toHaveCSS("background-color", BLACK);

  await page.reload();
  await expectDark(page);
  await expectMarked(page, "Dark");

  const another = await context.newPage();
  await another.goto("/pipeline");
  await expectDark(another);

  await chooseTheme(another, "Light");
  await expectLight(another);
  await another.reload();
  await expectLight(another);
  await expectMarked(another, "Light");
});

test("the menu is on every page, the not-found page included, and works from each", async ({ page, request }) => {
  const { deal, contact, organization } = await addLinkedDeal(request, "Themed");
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
  await page.emulateMedia({ colorScheme: "light" });
  for (const path of paths) {
    await page.goto(path);
    await chooseTheme(page, "Dark");
    await expectDark(page);
    await chooseTheme(page, "Light");
    await expectLight(page);
  }
});

test("a click elsewhere closes the menu", async ({ page }) => {
  await page.goto("/");
  await openMenu(page);
  // While the menu is open the rest of the page is hidden from the accessibility tree, so click by position.
  await page.mouse.click(640, 400);
  await expect(page.getByRole("menu")).toBeHidden();
});

test("the menu can be reached with Tab, shows a focus ring and works by keyboard", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(menuButton(page)).toBeVisible();
  for (let press = 0; press < 20; press += 1) {
    await page.keyboard.press("Tab");
    if (await menuButton(page).evaluate((button) => button === document.activeElement)) break;
  }
  await expect(menuButton(page)).toBeFocused();
  await expect(menuButton(page)).toHaveCSS("outline-style", "solid");

  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(themeChoice(page, "Light")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(themeChoice(page, "Dark")).toBeFocused();
  await page.keyboard.press("Enter");
  await expectDark(page);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(menuButton(page)).toBeFocused();
});

test("the choice outlasts signing out, and the sign-in screen follows it", async ({ page }) => {
  // A person of the test's own, so signing out ends no one else's sign-in.
  const person = await newPerson("Theme Tester");
  await page.emulateMedia({ colorScheme: "light" });
  await signInAs(page, person);
  await expect(menuButton(page)).toHaveText("TT");
  await chooseTheme(page, "Dark");

  await openMenu(page);
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  const signIn = page.getByRole("form", { name: "Sign in" });
  await expect(signIn).toBeVisible();
  await expectDark(page);
  await expect(signIn).toHaveCSS("background-color", BLACK);

  await page.reload();
  await expect(signIn).toBeVisible();
  await expectDark(page);
});

test.describe("signed out", () => {
  test.use({ signedIn: false });

  test("the sign-in screen follows System and the device", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.getByRole("form", { name: "Sign in" })).toBeVisible();
    await expectDark(page);
    await page.emulateMedia({ colorScheme: "light" });
    await expectLight(page);
  });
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

test("with nothing remembered, a dark device's page is dark before the app's script runs", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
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

test("when the browser refuses storage, the app opens on System and the menu still works", async ({ page }) => {
  await page.addInitScript(() => {
    for (const method of ["getItem", "setItem"] as const) {
      Storage.prototype[method] = () => {
        throw new DOMException("The user denied access to storage", "SecurityError");
      };
    }
  });
  await page.emulateMedia({ colorScheme: "light" });
  // With nowhere to keep it, the sign-in lasts only until the page reloads.
  const signIn = async () => {
    await page.getByLabel("Email").fill(WORKER_PERSON.email);
    await page.getByLabel("Password").fill(WORKER_PERSON.password);
    await page.getByRole("button", { name: "Sign in" }).click();
  };
  await page.goto("/");
  await signIn();
  await expectLight(page);
  await expectMarked(page, "System");

  await chooseTheme(page, "Dark");
  await expectDark(page);
  await expectMarked(page, "Dark");

  await page.reload();
  await signIn();
  await expectLight(page);
  await expectMarked(page, "System");
});

test("@devices the menu chooses the theme by touch in every layout, and shows today's date below the wide layout", async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch, "Needs a touch screen");
  await page.goto("/");
  await menuButton(page).tap();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  // The top bar has room for the date only in the wide layout, so in the others the menu shows it.
  await expect(menu.getByTestId("menu-date")).toBeVisible({ visible: page.viewportSize()!.width < 1024 });
  await expect(menu).toBeInViewport({ ratio: 1 });
  await themeChoice(page, "Dark").tap();
  await expectDark(page);
  await page.keyboard.press("Escape");
  await menuButton(page).tap();
  await themeChoice(page, "Light").tap();
  await expectLight(page);
});
