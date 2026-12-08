import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, type APIRequest, type APIRequestContext, type Locator, type Page } from "@playwright/test";

import { STAND_IN_PUBLISHABLE_KEY, TEST_ACCOUNT } from "../scripts/auth-stand-in.mjs";
import { sqliteUrl } from "../scripts/setup.mjs";
import { stackFor } from "../scripts/test-plan.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** This Playwright worker's own servers and database. */
export const stack = stackFor(Number(process.env.TEST_PARALLEL_INDEX ?? 0), process.env.DATABASE_URL!);
/** This worker's stand-in for Supabase Auth, which scripts/test-servers.mjs started. */
export const STAND_IN_URL = `http://127.0.0.1:${stack.authPort}`;
const stackEnv = { ...process.env, DATABASE_URL: stack.databaseUrl, SUPABASE_URL: STAND_IN_URL };

export const API = "/api";

/** Where the frontend's auth-js keeps the session in localStorage. */
export const AUTH_STORAGE_KEY = "accountable-auth";

export type Person = { email: string; password: string; name?: string | null };

/** Supabase's reply to a sign-in, which is also what auth-js stores. */
export type Session = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  expires_at: number;
  user: { id: string; email: string; user_metadata: Record<string, unknown> };
};

/** The person every page and the request fixture are signed in as, unless a test says otherwise. */
export const WORKER_PERSON: Person = TEST_ACCOUNT;

async function standInCall(route: string, init: RequestInit) {
  const reply = await fetch(`${STAND_IN_URL}${route}`, init);
  if (!reply.ok) throw new Error(`The stand-in refused ${route}: ${reply.status} ${await reply.text()}`);
  return reply.status === 204 ? null : reply.json();
}

/** This worker's stand-in for Supabase Auth, where tests add, rename and remove people. */
export const standIn = {
  /** Adds a person. token_lifetime, in seconds, makes their sign-in need renewing sooner. */
  add: (person: Person & { token_lifetime?: number }) =>
    standInCall("/stand-in/users", { method: "POST", body: JSON.stringify(person) }),
  /** A new display name, or null for none. It reaches their token at their next renewal or sign-in. */
  rename: (email: string, name: string | null) =>
    standInCall("/stand-in/users", { method: "POST", body: JSON.stringify({ email, name }) }),
  /** Removes a person, so their next renewal fails, as removing them in Supabase's dashboard does. */
  remove: (email: string) => standInCall("/stand-in/remove", { method: "POST", body: JSON.stringify({ email }) }),
  signIn: (person: Person): Promise<Session> =>
    standInCall("/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: STAND_IN_PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: person.email, password: person.password }),
    }),
};

let peopleMade = 0;

/** A person of the test's own, added to the stand-in, with an email no other test uses. */
export async function newPerson(name: string | null, extra: { token_lifetime?: number } = {}): Promise<Person> {
  peopleMade += 1;
  const tag = `${stack.authPort}-${Date.now()}-${peopleMade}`;
  const person = { email: `person-${tag}@accountable.example`, password: `password-${tag}`, name };
  await standIn.add({ ...person, ...extra });
  return person;
}

/** The browser storage that makes a page start signed in, for every address the tests open. */
export function signedInState(session: Session, origins: string[]) {
  const localStorage = [{ name: AUTH_STORAGE_KEY, value: JSON.stringify(session) }];
  return { cookies: [], origins: origins.map((origin) => ({ origin, localStorage })) };
}

/**
 * Signs the page in as this person, the way a stored sign-in from an earlier visit
 * would, then opens the address. Returns their session.
 */
export async function signInAs(page: Page, person: Person, address = "/") {
  const session = await standIn.signIn(person);
  if (!page.url().startsWith("http")) await page.goto(address);
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [AUTH_STORAGE_KEY, JSON.stringify(session)],
  );
  await page.goto(address);
  return session;
}

/** An API context of its own that sends this session's token, as the frontend does. */
export function requestAs(api: APIRequest, session: Session, baseURL?: string) {
  return api.newContext({ baseURL, extraHTTPHeaders: { Authorization: `Bearer ${session.access_token}` } });
}

function database(command: "seed" | "empty") {
  execFileSync("uv", ["run", "--no-sync", "python", "-m", "accountable.cli", command, "--yes"], {
    cwd: ROOT,
    env: stackEnv,
    stdio: "pipe",
  });
}

/** Puts the test database back to the sample data. */
export function resetToSampleData() {
  database("seed");
}

export function emptyDatabase() {
  database("empty");
}

export function isoDay(offsetDays = 0) {
  const day = new Date();
  day.setDate(day.getDate() + offsetDays);
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

async function post<T>(request: APIRequestContext, route: string, data: unknown): Promise<T> {
  const reply = await request.post(`${API}${route}`, { data });
  if (!reply.ok()) throw new Error(`POST ${route} failed: ${reply.status()} ${await reply.text()}`);
  return reply.json();
}

export function addOrganization(request: APIRequestContext, name: string, values: object = {}) {
  return post<{ id: number; name: string }>(request, "/organizations", { name, ...values });
}

export function addContact(request: APIRequestContext, name: string, organization_id: number, values: object = {}) {
  return post<{ id: number; name: string }>(request, "/contacts", { name, organization_id, ...values });
}

type DealFields = {
  organization_id: number;
  main_contact_id: number;
  stage?: string;
  value?: number;
  close_date?: string;
};

export function addDeal(request: APIRequestContext, name: string, fields: DealFields) {
  return post<{ id: number; name: string }>(request, "/deals", {
    name,
    value: 10000,
    stage: "new",
    close_date: isoDay(30),
    ...fields,
  });
}

export function addActivity(request: APIRequestContext, values: object) {
  return post<{ id: number }>(request, "/activities", values);
}

/** An organization, a contact and a deal, for tests that need one of each. */
export async function addLinkedDeal(request: APIRequestContext, name: string, deal: Partial<DealFields> = {}) {
  const organization = await addOrganization(request, `${name} Ltd`);
  const contact = await addContact(request, `${name} Contact`, organization.id);
  const added = await addDeal(request, name, {
    organization_id: organization.id,
    main_contact_id: contact.id,
    ...deal,
  });
  return { organization, contact, deal: added };
}

export async function chooseInPicker(page: Page, label: string, name: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page
    .getByRole("dialog")
    .last()
    .getByPlaceholder(/^Search /)
    .fill(name);
  await page.getByRole("option", { name }).first().click();
}

export function column(page: Page, stage: string) {
  return page.getByTestId(`column-${stage}`);
}

export function card(page: Page, name: string) {
  return page.locator(`[data-deal="${name}"]`);
}

export async function cardOrder(page: Page, stage: string) {
  return column(page, stage)
    .locator("[data-deal]")
    .evaluateAll((cards) => cards.map((item) => item.getAttribute("data-deal")));
}

type Spot = { x: number; y: number };

/** Drags with several small moves, because dnd-kit needs to see the pointer travel. */
export async function dragTo(page: Page, name: string, spot: Spot) {
  const box = (await card(page, name).boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 8, start.y + 8, { steps: 3 });
  await page.mouse.move(spot.x, spot.y, { steps: 12 });
  await page.mouse.move(spot.x, spot.y + 1);
  await page.mouse.up();
}

/** Drops just above the named card. */
export async function dropAbove(page: Page, name: string, target: string) {
  const box = (await card(page, target).boundingBox())!;
  await dragTo(page, name, { x: box.x + box.width / 2, y: box.y + 4 });
}

/** Drops at the end of a column, scrolling it there first if it's long. */
/**
 * Resolves with the reply to the board's next move. Start waiting before the drop or key
 * press: the board shows a move before it's saved, so the page can look done while the
 * save is still on its way.
 */
export function moveSaved(page: Page) {
  return page.waitForResponse(
    (reply) => /\/api\/deals\/\d+\/move$/.test(new URL(reply.url()).pathname) && reply.request().method() === "POST",
  );
}

export async function dropAtEnd(page: Page, name: string, stage: string) {
  await page.getByTestId(`cards-${stage}`).evaluate((list) => {
    list.scrollTop = list.scrollHeight;
  });
  const box = (await column(page, stage).boundingBox())!;
  await dragTo(page, name, { x: box.x + box.width / 2, y: box.y + box.height - 20 });
}

/** Presses keys at a person's pace, so the board has drawn each step before the next. */
export async function pressKeys(page: Page, ...keys: string[]) {
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
  }
}

export const COPY_WEB_PORT = stack.copyWebPort;
export const COPY_API_PORT = stack.copyApiPort;
export const COPY_URL = `http://127.0.0.1:${COPY_WEB_PORT}`;
/** The address the app prints. Tests use the number, so a slow name lookup can't stall them. */
export const COPY_ADDRESS = `http://localhost:${COPY_WEB_PORT}`;

/** A separate copy of the app, for tests that stop and restart it. */
export type AppCopy = {
  output: () => string;
  stop: (signal?: NodeJS.Signals) => Promise<number | null>;
};

export function makeCopyFolder() {
  const folder = mkdtempSync(path.join(tmpdir(), "accountable-copy-"));
  return {
    folder,
    database: path.join(folder, "copy.db"),
    remove: () => rmSync(folder, { recursive: true, force: true }),
  };
}

export function copyEnv(database: string, extra: Record<string, string> = {}) {
  return {
    ...process.env,
    DATABASE_URL: sqliteUrl(database),
    // The worker's own stand-in, so a page signed in for the worker is signed in here too.
    SUPABASE_URL: STAND_IN_URL,
    ACCOUNTABLE_WEB_PORT: String(COPY_WEB_PORT),
    ACCOUNTABLE_API_PORT: String(COPY_API_PORT),
    ACCOUNTABLE_VITE_CACHE: `${database}.vite`,
    ...extra,
  };
}

function trackedProcess(child: ChildProcess) {
  let output = "";
  child.stdout?.on("data", (chunk) => (output += chunk));
  child.stderr?.on("data", (chunk) => (output += chunk));
  const exited = new Promise<number | null>((resolve) => child.on("exit", (code) => resolve(code)));
  return { output: () => output, exited };
}

export function runDevScript(env: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, ["scripts/dev.mjs"], { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"] });
  return { child, ...trackedProcess(child) };
}

export async function startCopy(database: string, extra: Record<string, string> = {}): Promise<AppCopy> {
  const { child, output, exited } = runDevScript(copyEnv(database, extra));
  const deadline = Date.now() + 60_000;
  while (!output().includes("Accountable is running at")) {
    if (Date.now() > deadline || child.exitCode !== null) throw new Error(`The copy didn't start:\n${output()}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return {
    output,
    stop: (signal = "SIGINT") => {
      child.kill(signal);
      return exited;
    },
  };
}

export function portIsOpen(port: number) {
  return new Promise<boolean>((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

export function dataCommand(database: string, command: "seed" | "empty", extra: string[] = [], input?: string) {
  try {
    return execFileSync("npm", ["run", "--silent", command, "--", ...extra], {
      cwd: ROOT,
      env: copyEnv(database),
      input: input ?? "",
      stdio: ["pipe", "pipe", "pipe"],
      encoding: "utf8",
    });
  } catch (error) {
    return (error as { stdout?: string }).stdout ?? "";
  }
}

const HOLD_WRITES = `
import sqlite3, sys
connection = sqlite3.connect(sys.argv[1], isolation_level=None)
connection.execute("BEGIN IMMEDIATE")
print("locked", flush=True)
sys.stdin.read()
connection.execute("COMMIT")
`;

/**
 * Makes saves really slow, the way a running npm run seed does, with nothing faked
 * in the browser. Saves wait until the function this returns is called.
 */
export async function holdDatabaseWrites() {
  const child = spawn("uv", ["run", "--no-sync", "python", "-c", HOLD_WRITES, stack.database], {
    cwd: ROOT,
    env: stackEnv,
    stdio: ["pipe", "pipe", "inherit"],
  });
  await new Promise<void>((resolve) => child.stdout!.once("data", () => resolve()));
  return () => child.stdin!.end();
}

export function fillToLimits() {
  execFileSync("uv", ["run", "--no-sync", "python", "backend/tests/limits_data.py"], {
    cwd: ROOT,
    env: stackEnv,
    stdio: "pipe",
  });
}

/** Picks up a card and holds it over a spot, leaving the mouse button down. */
export async function holdOver(page: Page, name: string, spot: Spot) {
  const box = (await card(page, name).boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 8, start.y + 8, { steps: 3 });
  await page.mouse.move(spot.x, spot.y, { steps: 12 });
  await page.mouse.move(spot.x, spot.y + 1);
}

type Point = { x: number; y: number };

/**
 * Sends a touch gesture built in the page, because Playwright's touchscreen only taps.
 * Every event goes to the element under the first point, as a real touch's do, so dnd-kit's
 * touch sensor follows it in Chrome and WebKit alike.
 */
async function touchGesture(page: Page, points: Point[], holdMs: number) {
  await page.evaluate(
    async ({ points, holdMs }) => {
      const [first] = points;
      const target = document.elementFromPoint(first.x, first.y);
      if (!target) throw new Error(`Nothing to touch at ${first.x}, ${first.y}`);
      const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      // WebKit has no Touch constructor, only its older document.createTouch and createTouchList.
      const legacy = document as unknown as {
        createTouch?: (...args: unknown[]) => Touch;
        createTouchList?: (...touches: Touch[]) => Touch[];
      };
      const makeTouch = (x: number, y: number): Touch =>
        legacy.createTouch
          ? legacy.createTouch(window, target, 1, x + scrollX, y + scrollY, x, y)
          : new Touch({ identifier: 1, target, clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY });
      const list = (items: Touch[]) => legacy.createTouchList?.(...items) ?? items;
      const send = (type: string, { x, y }: { x: number; y: number }) => {
        const touch = makeTouch(x, y);
        const touches = list(type === "touchend" ? [] : [touch]);
        target.dispatchEvent(
          new TouchEvent(type, {
            touches,
            targetTouches: touches,
            changedTouches: list([touch]),
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
      };
      send("touchstart", first);
      await pause(holdMs);
      for (const point of points.slice(1)) {
        send("touchmove", point);
        await pause(16);
      }
      send("touchend", points[points.length - 1]);
    },
    { points, holdMs },
  );
}

function pathBetween(from: Point, to: Point, steps: number): Point[] {
  return Array.from({ length: steps + 1 }, (_, step) => ({
    x: from.x + ((to.x - from.x) * step) / steps,
    y: from.y + ((to.y - from.y) * step) / steps,
  }));
}

/** Presses and holds past dnd-kit's 250ms, then drags in small moves and lets go. */
export async function touchHoldAndDrag(page: Page, from: Point, to: Point, { steps = 20, endHoldMs = 300 } = {}) {
  // A pause at the end, so a drag held by the screen's edge has time to scroll the board.
  const end = Array.from({ length: Math.ceil(endHoldMs / 16) }, () => ({ ...to }));
  await touchGesture(page, [...pathBetween(from, to, steps), ...end], 400);
}

/** A quick swipe with no hold, as a person scrolling or flicking past would make. */
export async function touchSwipe(page: Page, from: Point, to: Point) {
  await touchGesture(page, pathBetween(from, to, 8), 30);
}

/** The middle of an element on screen. */
export async function middleOf(locator: Locator): Promise<Point> {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Fails if the page itself is wider than the window. Only the pipeline board may scroll sideways. */
export async function expectNoSidewaysScroll(page: Page) {
  const widths = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    window: document.documentElement.clientWidth,
  }));
  expect(widths.page, "The page scrolls sideways").toBeLessThanOrEqual(widths.window);
}

/**
 * Fails if anything that can be tapped is under 44 by 44px. A link inside a line of text is
 * left out, as WCAG's target size rule leaves it out, and a box inside its label is
 * measured by its label.
 */
export async function expectTapTargets(page: Page) {
  const small = await page.evaluate(() => {
    const TAPPABLE =
      'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="combobox"], [role="menuitem"], [role="menuitemradio"], [role="option"], [role="tab"], [tabindex="0"]';
    /** Hidden, read only by screen readers, drawn at no size, or a link inside a line of text. */
    function leftOut(element: HTMLElement) {
      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || style.display === "none") return true;
      if (element.closest("[aria-hidden='true'], .sr-only")) return true;
      const box = element.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) return true;
      return element.tagName === "A" && style.display === "inline";
    }
    const found: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>(TAPPABLE)) {
      if (leftOut(element)) continue;
      let box = element.getBoundingClientRect();
      const label = element.closest("label");
      if (label) box = label.getBoundingClientRect();
      // Half a pixel either way, for sizes that land between pixels.
      if (box.width < 43.5 || box.height < 43.5) {
        const name = element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 40) ?? "";
        found.push(`${element.tagName.toLowerCase()} "${name}" ${Math.round(box.width)}x${Math.round(box.height)}`);
      }
    }
    return found;
  });
  expect(small, "Tap targets under 44 by 44px").toEqual([]);
}
