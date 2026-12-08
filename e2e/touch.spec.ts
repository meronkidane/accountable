import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addActivity, addLinkedDeal, chooseInPicker, emptyDatabase, isoDay } from "./helpers";

function dialog(page: Page) {
  return page.getByRole("dialog");
}

/*
 * Everything Accountable does, done by touch alone on a phone or tablet (criterion 3): every
 * press here is a tap. On a phone the tables are lists with a More menu on each item; on a
 * tablet they stay tables with Edit and Delete on each row.
 */
// Skipped first, where there's no touch screen, so nothing is set up for nothing.
test.beforeEach(({ needsTouch }) => needsTouch);
test.beforeEach(emptyDatabase);

function compact(page: Page) {
  return page.viewportSize()!.width < 768;
}

async function goToSection(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name }).tap();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

/** Edit or Delete on a list item or table row, by touch. */
async function rowAction(page: Page, name: string, action: "Edit" | "Delete") {
  if (compact(page)) {
    await page.getByRole("button", { name: `More for ${name}` }).tap();
    await page.getByRole("menuitem", { name: action }).tap();
  } else {
    await page.getByRole("button", { name: `${action} ${name}` }).tap();
  }
}

/** A field filled by touch: tapped first, as a person would, then typed into. */
async function fillIn(field: Locator, text: string) {
  await field.tap();
  await field.fill(text);
}

async function findInList(page: Page, noun: string, text: string) {
  await fillIn(page.getByRole("searchbox", { name: `Search ${noun}` }), text);
}

function record(page: Page, name: string) {
  return page.getByRole("link", { name: new RegExp(`^${name}`) });
}

test("@devices an organization: add, find, sort, edit and delete, by touch", async ({ page }) => {
  await page.goto("/");
  await goToSection(page, "Organizations");

  for (const name of ["Zephyr Mills", "Alder Works"]) {
    await page.getByRole("button", { name: "Add organization" }).first().tap();
    await fillIn(dialog(page).getByLabel("Name", { exact: true }), name);
    await page.getByRole("button", { name: "Save organization" }).tap();
    await expect(page.getByRole("dialog")).toBeHidden();
  }

  // Sort by name, descending.
  if (compact(page)) {
    await page.getByRole("button", { name: /^Sort by Name/ }).tap();
    await page.getByRole("menuitemcheckbox", { name: /^Name/ }).tap();
  } else {
    await page.getByRole("button", { name: "Name" }).tap();
  }
  await expect(page).toHaveURL(/sort=name&dir=desc/);
  await expect(record(page, "Zephyr Mills")).toBeVisible();

  await findInList(page, "organizations", "alder");
  await expect(record(page, "Zephyr Mills")).toBeHidden();

  await rowAction(page, "Alder Works", "Edit");
  await fillIn(dialog(page).getByLabel("Industry", { exact: true }), "Timber");
  await page.getByRole("button", { name: "Save organization" }).tap();
  await expect(page.getByRole("dialog")).toBeHidden();

  await record(page, "Alder Works").tap();
  await expect(page.getByRole("heading", { level: 1, name: "Alder Works" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Timber");
  await page.goBack();

  await rowAction(page, "Alder Works", "Delete");
  await page.getByRole("button", { name: "Delete organization" }).tap();
  await expect(record(page, "Alder Works")).toBeHidden();
});

test("@devices a contact: add, filter by status, edit and delete, by touch", async ({ page, request }) => {
  await addLinkedDeal(request, "Seed");
  await page.goto("/contacts");

  await page.getByRole("button", { name: "Add contact" }).tap();
  await fillIn(dialog(page).getByLabel("Name", { exact: true }), "Rosa Lind");
  await chooseInPicker(page, "Organization", "Seed Ltd");
  await fillIn(dialog(page).getByLabel("Email", { exact: true }), "rosa@example.com");
  await dialog(page).getByLabel("Status", { exact: true }).selectOption("qualified");
  await page.getByRole("button", { name: "Save contact" }).tap();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page
    .getByRole("group", { name: "Filter by status" })
    .getByRole("button", { name: /^Qualified/ })
    .tap();
  await expect(page).toHaveURL(/status=qualified/);
  await expect(record(page, "Rosa Lind")).toBeVisible();
  await expect(record(page, "Seed Contact")).toBeHidden();

  await rowAction(page, "Rosa Lind", "Edit");
  await fillIn(dialog(page).getByLabel("Job title", { exact: true }), "Buyer");
  await page.getByRole("button", { name: "Save contact" }).tap();
  await expect(page.getByRole("dialog")).toBeHidden();

  await rowAction(page, "Rosa Lind", "Delete");
  await page.getByRole("button", { name: "Delete contact" }).tap();
  await expect(record(page, "Rosa Lind")).toBeHidden();
});

test("@devices a deal: add, find, edit and delete, by touch", async ({ page, request }) => {
  await addLinkedDeal(request, "Seed");
  await page.goto("/deals");

  await page.getByRole("button", { name: "Add deal" }).tap();
  await fillIn(dialog(page).getByLabel("Name", { exact: true }), "Harbor refit");
  await chooseInPicker(page, "Organization", "Seed Ltd");
  await chooseInPicker(page, "Main contact", "Seed Contact");
  await fillIn(dialog(page).getByLabel("Value", { exact: true }), "25000");
  await dialog(page).getByLabel("Close date", { exact: true }).fill(isoDay(40));
  await page.getByRole("button", { name: "Save deal" }).tap();
  await expect(page.getByRole("dialog")).toBeHidden();

  await findInList(page, "deals", "harbor");
  await expect(record(page, "Harbor refit")).toBeVisible();
  await expect(record(page, "Seed")).toBeHidden();

  await rowAction(page, "Harbor refit", "Edit");
  await fillIn(dialog(page).getByLabel("Value", { exact: true }), "30000");
  await page.getByRole("button", { name: "Save deal" }).tap();
  await expect(page.getByRole("dialog")).toBeHidden();
  // The list item, or the table row, shows the new value.
  const shown = compact(page) ? record(page, "Harbor refit") : page.getByRole("row", { name: /Harbor refit/ });
  await expect(shown).toContainText("$30,000");

  await rowAction(page, "Harbor refit", "Delete");
  await page.getByRole("button", { name: "Delete deal" }).tap();
  await expect(record(page, "Harbor refit")).toBeHidden();
});

test("@devices an activity: log, edit and delete, and a follow-up ticked done, by touch", async ({ page, request }) => {
  const { contact } = await addLinkedDeal(request, "Seed");
  await addActivity(request, {
    contact_id: contact.id,
    type: "call",
    description: "Ring back",
    occurred_at: `${isoDay(-1)}T10:00:00Z`,
    follow_up_date: isoDay(-1),
  });
  await page.goto(`/contacts/${contact.id}`);

  await page.getByRole("button", { name: "Log activity" }).tap();
  await fillIn(dialog(page).getByLabel("Description", { exact: true }), "Sent the quote");
  await page.getByRole("button", { name: "Save activity" }).tap();
  await expect(page.getByRole("dialog")).toBeHidden();
  const entry = page.getByTestId("timeline-entry").filter({ hasText: "Sent the quote" });
  await expect(entry).toBeVisible();

  if (compact(page)) {
    await entry.getByRole("button", { name: "More for Sent the quote" }).tap();
    await page.getByRole("menuitem", { name: "Edit" }).tap();
  } else {
    await entry.getByRole("button", { name: "Edit Sent the quote" }).tap();
  }
  await fillIn(dialog(page).getByLabel("Description", { exact: true }), "Sent the final quote");
  await page.getByRole("button", { name: "Save activity" }).tap();
  const edited = page.getByTestId("timeline-entry").filter({ hasText: "Sent the final quote" });
  await expect(edited).toBeVisible();

  if (compact(page)) {
    await edited.getByRole("button", { name: "More for Sent the final quote" }).tap();
    await page.getByRole("menuitem", { name: "Delete" }).tap();
  } else {
    await edited.getByRole("button", { name: "Delete Sent the final quote" }).tap();
  }
  await page.getByRole("button", { name: "Delete activity" }).tap();
  await expect(edited).toBeHidden();

  await goToSection(page, "Dashboard");
  const followUp = page.getByTestId("follow-up").filter({ hasText: "Ring back" });
  await followUp.getByRole("checkbox", { name: "Mark Ring back done" }).tap();
  await expect(followUp).toBeHidden();
});
