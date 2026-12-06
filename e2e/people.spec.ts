import type { APIRequestContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addActivity, addLinkedDeal, newPerson, requestAs, resetToSampleData, standIn, type Person } from "./helpers";

test.beforeAll(resetToSampleData);

/** Today as a record page shows it, such as "Dec 5, 2026". */
const TODAY = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** An API context that acts as this person, signed in afresh so their token carries their current name. */
async function actingAs(playwright: { request: Parameters<typeof requestAs>[0] }, person: Person, baseURL?: string) {
  return requestAs(playwright.request, await standIn.signIn(person), baseURL);
}

async function patch(api: APIRequestContext, route: string, data: object) {
  const reply = await api.patch(`/api${route}`, { data });
  expect(reply.ok(), `PATCH ${route}: ${await reply.text()}`).toBe(true);
}

function details(page: Page) {
  return page.getByRole("region", { name: "Details" });
}

async function expectWhoDidIt(page: Page, address: string, added: string, changed: string | null) {
  await page.goto(address);
  await expect(details(page)).toContainText(`Added${added}, ${TODAY}`);
  if (changed) await expect(details(page)).toContainText(`Last changed${changed}, ${TODAY}`);
  else await expect(details(page).getByText("Last changed")).toHaveCount(0);
}

test("each record shows who added it and who last changed it (U7, U9)", async ({ page, playwright, baseURL }) => {
  const dana = await newPerson("Dana Reyes");
  const sam = await newPerson("Sam Carter");
  const asDana = await actingAs(playwright, dana, baseURL);
  const asSam = await actingAs(playwright, sam, baseURL);

  const { organization, contact, deal } = await addLinkedDeal(asDana, "Shared deal");
  await addActivity(asDana, { deal_id: deal.id, description: "Dana's call" });
  await patch(asSam, `/organizations/${organization.id}`, { industry: "Shipping" });
  // A win changes the deal, and makes its main contact a customer, which changes the contact too.
  await patch(asSam, `/deals/${deal.id}`, { stage: "won" });

  await expectWhoDidIt(page, `/organizations/${organization.id}`, "Dana Reyes", "Sam Carter");
  await expectWhoDidIt(page, `/contacts/${contact.id}`, "Dana Reyes", "Sam Carter");
  await expectWhoDidIt(page, `/deals/${deal.id}`, "Dana Reyes", "Sam Carter");

  const entries = page.getByTestId("timeline-entry");
  await expect(entries.filter({ hasText: "Dana's call" })).toContainText("Added by Dana Reyes");
  const stageChange = entries.filter({ hasText: "Moved from" }).first();
  await expect(stageChange).toBeVisible();
  await expect(stageChange).not.toContainText("Added by");
  await expect(stageChange).not.toContainText("Sample data");

  await asDana.dispose();
  await asSam.dispose();
});

test("a new display name shows on every record after the person's next request (U8)", async ({
  page,
  playwright,
  baseURL,
}) => {
  const person = await newPerson("Robin Old");
  const asBefore = await actingAs(playwright, person, baseURL);
  const { contact } = await addLinkedDeal(asBefore, "Renamed deal");
  await asBefore.dispose();
  await expectWhoDidIt(page, `/contacts/${contact.id}`, "Robin Old", null);

  await standIn.rename(person.email, "Robin New");
  // The new name reaches their token when they next sign in or renew, and the backend on their next request.
  const asAfter = await actingAs(playwright, person, baseURL);
  expect((await asAfter.get("/api/meta")).ok()).toBe(true);
  await asAfter.dispose();

  await expectWhoDidIt(page, `/contacts/${contact.id}`, "Robin New", null);
});

test("someone with no display name shows by email (U8)", async ({ page, playwright, baseURL }) => {
  const person = await newPerson(null);
  const api = await actingAs(playwright, person, baseURL);
  const { organization } = await addLinkedDeal(api, "Nameless deal");
  await api.dispose();
  await expectWhoDidIt(page, `/organizations/${organization.id}`, person.email, null);
});

test("someone removed from Supabase keeps their name on what they added (U8)", async ({
  page,
  playwright,
  baseURL,
}) => {
  const person = await newPerson("Gone Person");
  const api = await actingAs(playwright, person, baseURL);
  const { deal } = await addLinkedDeal(api, "Left behind");
  await api.dispose();
  await standIn.remove(person.email);
  await expectWhoDidIt(page, `/deals/${deal.id}`, "Gone Person", null);
});

test("sample records and their activities show Sample data (M6, U8)", async ({ page, request }) => {
  const organizations: { id: number; name: string }[] = await (await request.get("/api/organizations")).json();
  const harbor = organizations.find((organization) => organization.name === "Harbor & Pine")!;
  await page.goto(`/organizations/${harbor.id}`);
  await expect(details(page)).toContainText("AddedSample data, ");
  await expect(details(page).getByText("Last changed")).toHaveCount(0);

  const activity = page
    .getByTestId("timeline-entry")
    .filter({ has: page.getByRole("button", { name: /^Edit / }) })
    .first();
  await expect(activity).toContainText("Sample data");
});
