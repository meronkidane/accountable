import type { APIRequestContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addContact, addDeal, addOrganization, emptyDatabase } from "./helpers";

test.beforeEach(emptyDatabase);

function box(page: Page) {
  return page.getByRole("combobox", { name: "Search" });
}

function results(page: Page) {
  return page.getByRole("listbox");
}

function heading(page: Page, name: string) {
  return page.getByRole("heading", { level: 1, name });
}

/** Two organizations, each with a contact and a deal of the same name, so only the organization tells them apart. */
async function twoOfEach(request: APIRequestContext) {
  const harbor = await addOrganization(request, "Harbor & Pine");
  const northwind = await addOrganization(request, "Northwind Harbor");
  const harborContact = await addContact(request, "Lee Park", harbor.id);
  const northwindContact = await addContact(request, "Lee Park", northwind.id);
  const harborDeal = await addDeal(request, "Annual support", {
    organization_id: harbor.id,
    main_contact_id: harborContact.id,
  });
  await addDeal(request, "Annual support", { organization_id: northwind.id, main_contact_id: northwindContact.id });
  return { harbor, northwind, harborContact, harborDeal };
}

test("N9: finds organizations, contacts and deals by any part of their name, in any case", async ({
  page,
  request,
}) => {
  await twoOfEach(request);
  await page.goto("/");

  await box(page).fill("HARBOR");

  const found = results(page);
  await expect(found.getByRole("group", { name: "Organizations" }).getByRole("option")).toHaveText([
    "Harbor & Pine",
    "Northwind Harbor",
  ]);
  await expect(found.getByRole("group", { name: "Contacts" })).toHaveCount(0);
  await expect(found.getByRole("group", { name: "Deals" })).toHaveCount(0);
});

test("N9: searches from the first character", async ({ page, request }) => {
  await addOrganization(request, "Quill Paper");
  await page.goto("/");

  await box(page).pressSequentially("q");

  await expect(results(page).getByRole("option", { name: "Quill Paper" })).toBeVisible();
});

test("N10: contacts and deals show their organization, so two of the same name can be told apart", async ({
  page,
  request,
}) => {
  await twoOfEach(request);
  await page.goto("/");

  await box(page).fill("lee");
  await expect(results(page).getByRole("group", { name: "Contacts" }).getByRole("option")).toHaveText([
    /Lee Park\s*Harbor & Pine/,
    /Lee Park\s*Northwind Harbor/,
  ]);

  await box(page).fill("annual");
  await expect(results(page).getByRole("group", { name: "Deals" }).getByRole("option")).toHaveText([
    /Annual support\s*Harbor & Pine/,
    /Annual support\s*Northwind Harbor/,
  ]);
});

test("N10: each group is sorted by name, shows up to 5, and bolds the match", async ({ page, request }) => {
  for (const letter of "GFEDCBA") await addOrganization(request, `${letter} Supply`);
  await page.goto("/");

  await box(page).fill("supp");

  const options = results(page).getByRole("group", { name: "Organizations" }).getByRole("option");
  await expect(options).toHaveText(["A Supply", "B Supply", "C Supply", "D Supply", "E Supply"]);
  await expect(options.first().locator("strong")).toHaveText("Supp");
});

test('N10: no matches at all says "No matches for" and the text', async ({ page, request }) => {
  await addOrganization(request, "Harbor & Pine");
  await page.goto("/");

  await box(page).fill("zebra");

  await expect(page.getByText('No matches for "zebra"')).toBeVisible();
  await expect(page.getByRole("option")).toHaveCount(0);
});

test("N11: choosing a result opens its record, closes the results and clears the box", async ({ page, request }) => {
  const { harborContact } = await twoOfEach(request);
  await page.goto("/pipeline");

  await box(page).fill("lee");
  await results(page)
    .getByRole("option", { name: /Harbor & Pine/ })
    .click();

  await expect(page).toHaveURL(`/contacts/${harborContact.id}`);
  await expect(heading(page, "Lee Park")).toBeVisible();
  await expect(results(page)).toHaveCount(0);
  await expect(box(page)).toHaveValue("");
});

test("N11: the arrow keys move through the results, Enter opens one and Escape closes them", async ({
  page,
  request,
}) => {
  const { northwind } = await twoOfEach(request);
  await page.goto("/");
  await expect(box(page)).toHaveAttribute("aria-expanded", "false");

  await box(page).fill("harbor");
  await expect(results(page).getByRole("option")).toHaveCount(2);
  await expect(box(page)).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(results(page)).toHaveCount(0);
  await expect(box(page)).toHaveAttribute("aria-expanded", "false");
  await expect(box(page)).toHaveValue("harbor");

  await box(page).press("Backspace");
  await expect(results(page).getByRole("option")).toHaveCount(2);
  await page.keyboard.press("ArrowDown");
  await expect(results(page).getByRole("option", { name: "Northwind Harbor" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(`/organizations/${northwind.id}`);
  await expect(heading(page, "Northwind Harbor")).toBeVisible();
});

test("N11: each new reply highlights its own first result, so Enter never opens an older choice", async ({
  page,
  request,
}) => {
  await twoOfEach(request);
  const arbor = await addOrganization(request, "Arbor Labs");
  await page.goto("/");

  await box(page).fill("harbor");
  await expect(results(page).getByRole("option")).toHaveCount(2);
  await page.keyboard.press("ArrowDown");
  const northwind = results(page).getByRole("option", { name: "Northwind Harbor" });
  await expect(northwind).toHaveAttribute("aria-selected", "true");

  // Northwind Harbor is in the new reply too, but Arbor Labs comes first.
  await box(page).fill("rbor");
  await expect(results(page).getByRole("option")).toHaveCount(3);
  await expect(results(page).getByRole("option", { name: "Arbor Labs" })).toHaveAttribute("aria-selected", "true");
  await expect(northwind).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(`/organizations/${arbor.id}`);
});

test("N10: full groups all show without scrolling at 1280 by 720", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const number of [1, 2, 3, 4, 5]) {
    const organization = await addOrganization(request, `Garden ${number}`);
    const contact = await addContact(request, `Gardener ${number}`, organization.id);
    await addDeal(request, `Garden care ${number}`, { organization_id: organization.id, main_contact_id: contact.id });
  }
  await page.goto("/");

  await box(page).fill("garden");
  await expect(results(page).getByRole("option")).toHaveCount(15);

  const lastDeal = results(page).getByRole("group", { name: "Deals" }).getByRole("option").last();
  await expect(lastDeal).toBeInViewport({ ratio: 1 });
  const panel = page.locator("[data-radix-popper-content-wrapper] > *");
  const scrolls = await panel.evaluate((element) => element.scrollHeight > element.clientHeight);
  expect(scrolls).toBe(false);
});

test("N11: a failed search says so, and typing again tries again", async ({ page, request, expectConsoleError }) => {
  // The browser reports the failed reply itself, which is what this test sets up.
  expectConsoleError(/status of 500/);
  await addOrganization(request, "Harbor & Pine");
  let failing = true;
  await page.route("**/api/search?**", (route) =>
    failing
      ? route.fulfill({ status: 500, contentType: "application/json", body: '{"detail": "Something went wrong."}' })
      : route.fallback(),
  );
  await page.goto("/");

  await box(page).fill("harbor");
  await expect(page.getByText("Couldn't search. Try typing again.")).toBeVisible();

  failing = false;
  await box(page).press("Backspace");
  await expect(results(page).getByRole("option", { name: "Harbor & Pine" })).toBeVisible();
  await expect(page.getByText("Couldn't search. Try typing again.")).toHaveCount(0);
});

test("N12: a table's search box still matches every text column", async ({ page, request }) => {
  const organization = await addOrganization(request, "Harbor & Pine");
  await addContact(request, "Lee Park", organization.id, { email: "lee@quietmail.example" });
  await page.goto("/contacts");

  await page.getByRole("searchbox", { name: "Search contacts" }).fill("quietmail");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("Lee Park");

  // The top bar's search finds names only.
  await box(page).fill("quietmail");
  await expect(page.getByText('No matches for "quietmail"')).toBeVisible();
});

test.describe("over the whole screen on a phone @devices", () => {
  test.beforeEach(({ page }) => {
    test.skip(page.viewportSize()!.width >= 768, "Search opens over the whole screen only in the compact layout");
  });

  function openButton(page: Page) {
    return page.getByRole("banner").getByRole("button", { name: "Search" });
  }

  /** Taps the search button and waits for the panel's box, focused and ready to type. */
  async function openSearch(page: Page) {
    await openButton(page).click();
    await expect(box(page)).toBeFocused();
  }

  test("the search button opens the box at the top, ready to type, and a result opens its record", async ({
    page,
    request,
  }) => {
    const { harborDeal } = await twoOfEach(request);
    await page.goto("/contacts");
    await expect(box(page)).toBeHidden();
    await openSearch(page);
    await expect(box(page)).toBeFocused();
    const top = (await box(page).boundingBox())!;
    expect(top.y).toBeLessThan(80);

    await page.keyboard.type("annual");
    await results(page)
      .getByRole("option", { name: /Annual support.*Harbor & Pine/ })
      .click();
    await expect(page).toHaveURL(new RegExp(`/deals/${harborDeal.id}$`));
    await expect(box(page)).toBeHidden();
    // Back returns to the page search was opened from, not to the panel.
    await page.goBack();
    await expect(page).toHaveURL(/\/contacts$/);
    await expect(box(page)).toBeHidden();
  });

  test("Close, Escape and back each close it", async ({ page }) => {
    await page.goto("/contacts");
    await openSearch(page);
    await page.getByRole("button", { name: "Close" }).click();
    await expect(box(page)).toBeHidden();

    await openSearch(page);
    await page.keyboard.press("Escape");
    await expect(box(page)).toBeHidden();

    await openSearch(page);
    await page.goBack();
    await expect(box(page)).toBeHidden();
    await expect(page).toHaveURL(/\/contacts$/);
  });

  test("what's typed survives turning the phone", async ({ page, request }) => {
    await twoOfEach(request);
    await page.goto("/");
    await openSearch(page);
    await page.keyboard.type("harbor");
    await expect(results(page)).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(box(page)).toHaveValue("harbor");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(box(page)).toHaveValue("harbor");
    await expect(box(page)).toBeVisible();
  });
});
