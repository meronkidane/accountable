import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  STAND_IN_URL,
  WORKER_PERSON,
  addLinkedDeal,
  newPerson,
  resetToSampleData,
  signInAs,
  standIn,
  type Person,
} from "./helpers";

test.beforeAll(resetToSampleData);

const MISMATCH = "That email and password don't match.";
const UNREACHABLE = "Can't reach the sign-in service. Check your internet connection.";
const PASSWORD_SIGN_IN = `${STAND_IN_URL}/auth/v1/token?grant_type=password`;

function signInButton(page: Page) {
  return page.getByRole("button", { name: "Sign in" });
}

async function signInOnScreen(page: Page, { email, password }: Pick<Person, "email" | "password">) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await signInButton(page).click();
}

async function expectSignInScreen(page: Page, address: string) {
  await expect(signInButton(page)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(address);
}

test.describe("signed out", () => {
  test.use({ signedIn: false });

  test("every address shows the sign-in screen, and signing in opens it (U1)", async ({ page, request }) => {
    const { deal } = await addLinkedDeal(request, "Behind the sign-in");
    const addresses = ["/", "/organizations", "/contacts", "/deals", "/pipeline", `/deals/${deal.id}`, "/nowhere"];
    const reads: string[] = [];
    page.on("request", (sent) => {
      if (new URL(sent.url()).pathname.startsWith("/api")) reads.push(sent.url());
    });

    for (const address of addresses) {
      await page.goto(address);
      await expectSignInScreen(page, address);
    }
    expect(reads, "Nothing is read while signed out").toEqual([]);

    await page.goto("/deals?q=Behind");
    await signInOnScreen(page, WORKER_PERSON);
    await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Behind the sign-in" })).toBeVisible();
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe("/deals?q=Behind");
  });

  test("says how to get an account, and offers no other way in (U2)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("No account? Ask whoever runs Accountable to add you.")).toBeVisible();
    await expect(page.getByRole("link")).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(1);
  });

  test("a wrong password says the email and password don't match (U3)", async ({ page, expectConsoleError }) => {
    expectConsoleError(/status of 400/);
    await page.goto("/");
    await signInOnScreen(page, { email: WORKER_PERSON.email, password: "not the password" });
    await expect(page.getByRole("alert")).toHaveText(MISMATCH);
    await expect(signInButton(page)).toBeEnabled();
  });

  test("when Supabase can't be reached, it says so and keeps what was typed (U3)", async ({
    page,
    expectConsoleError,
  }) => {
    expectConsoleError(/ERR_FAILED|ERR_CONNECTION/);
    await page.route(PASSWORD_SIGN_IN, (route) => route.abort("connectionrefused"));
    await page.goto("/");
    await signInOnScreen(page, WORKER_PERSON);
    await expect(page.getByRole("alert")).toHaveText(UNREACHABLE);
    await expect(page.getByLabel("Email")).toHaveValue(WORKER_PERSON.email);
    await expect(page.getByLabel("Password")).toHaveValue(WORKER_PERSON.password);

    await page.unroute(PASSWORD_SIGN_IN);
    await signInButton(page).click();
    await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
  });

  test("Sign in sends once, however quickly it's pressed (U3)", async ({ page }) => {
    let sent = 0;
    await page.route(PASSWORD_SIGN_IN, async (route) => {
      sent += 1;
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.continue();
    });
    await page.goto("/");
    await page.getByLabel("Email").fill(WORKER_PERSON.email);
    await page.getByLabel("Password").fill(WORKER_PERSON.password);
    await signInButton(page).dblclick();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
    expect(sent).toBe(1);
  });
});

test.describe("signed in", () => {
  test("stays signed in after a reload (U4)", async ({ page }) => {
    await page.goto("/contacts");
    await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
    await expect(signInButton(page)).toHaveCount(0);
  });

  test("someone removed in Supabase reaches the sign-in screen on their next action, at the same address (U4)", async ({
    page,
    expectConsoleError,
  }) => {
    // The removed person's renewal is refused, and the backend may refuse their last token, which the browser logs.
    expectConsoleError(/status of 40[01]/);
    // The backend takes a token until it runs out, so a short one shows the removal quickly.
    const leaving = await newPerson("Leaving Soon", { token_lifetime: 2 });
    await signInAs(page, leaving, "/organizations");
    await expect(page.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();

    await standIn.remove(leaving.email);
    await page.waitForTimeout(2500);
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Contacts" }).click();

    await expectSignInScreen(page, "/contacts");
    await signInOnScreen(page, WORKER_PERSON);
    await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/contacts");
  });
});

// Sam Carter is in the sample data. The table's own search keeps him on its first page.
const SAM_CARTER = "/contacts?q=Sam%20Carter";

test("signing out shows the sign-in screen and forgets everything read before (U6)", async ({
  page,
  expectConsoleError,
}) => {
  // Signing out globally would end the worker person's other sessions, so this uses a person of its own.
  const person = await newPerson("Signing Out");
  await signInAs(page, person, SAM_CARTER);
  await expect(page.getByRole("link", { name: "Sam Carter" })).toBeVisible();

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expectSignInScreen(page, SAM_CARTER);
  await expect(page.getByText("Sam Carter")).toHaveCount(0);

  // With the API cut off, anything that shows after signing in again could only come from what the app kept.
  expectConsoleError(/ERR_FAILED|status of 5\d\d/);
  const reads: string[] = [];
  await page.route("**/api/**", (route) => {
    reads.push(route.request().url());
    return route.abort();
  });
  await signInOnScreen(page, WORKER_PERSON);
  await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
  await expect.poll(() => reads.length).toBeGreaterThan(0);
  await expect(page.getByText("Sam Carter")).toHaveCount(0);
  await expect(page.locator("tbody tr")).toHaveCount(0);
});

test("every API route refuses a request without a sign-in (U5)", async ({ playwright, baseURL }) => {
  const signedOut = await playwright.request.newContext({ baseURL });
  for (const [method, route] of [
    ["GET", "/api/organizations"],
    ["GET", "/api/meta"],
    ["POST", "/api/deals"],
  ] as const) {
    const reply = await signedOut.fetch(route, { method, data: method === "POST" ? {} : undefined });
    expect(reply.status(), `${method} ${route}`).toBe(401);
    expect(await reply.json()).toMatchObject({ detail: "Sign in to continue." });
  }
  await signedOut.dispose();
});
