import { expect, test } from "./fixtures";
import { API, resetToSampleData } from "./helpers";

/*
 * The five answers within two clicks on a laptop, and within a few taps on a phone or tablet
 * (H9). Tagged so every device project runs them, in Chrome and WebKit.
 */
test.beforeAll(resetToSampleData);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("summary")).toBeVisible();
});

test("@devices which companies we deal with is one click away", async ({ page }) => {
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Organizations" }).click();
  await expect(page.getByRole("link", { name: "Harbor & Pine" })).toBeVisible();
});

test("@devices who our contacts are is one click away", async ({ page }) => {
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByRole("link", { name: "Aisha Rahman" })).toBeVisible();
});

test("@devices what's in the pipeline is one click away", async ({ page }) => {
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByTestId("column-negotiation").locator("[data-deal]").first()).toBeVisible();
});

test("@devices what happened last with a customer is two clicks away", async ({ page, request }) => {
  // Any customer with something on their timeline. The compact list doesn't show last activity, so it's read here.
  const contacts: { name: string; status: string; last_activity: string | null }[] = await (
    await request.get(`${API}/contacts`)
  ).json();
  const customer = contacts.find((contact) => contact.status === "customer" && contact.last_activity)!;
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Contacts" }).click();
  await page.getByRole("link", { name: new RegExp(`^${customer.name}`) }).click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(page.getByTestId("timeline-entry").first()).toBeVisible();
});

test("@devices what needs doing next is on the dashboard itself", async ({ page }) => {
  await expect(page.getByTestId("follow-up").first()).toBeVisible();
  await expect(page.getByTestId("follow-up-counts")).toContainText("overdue");
});
