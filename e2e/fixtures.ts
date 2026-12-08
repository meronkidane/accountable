import { expect, test as base } from "@playwright/test";

import {
  COPY_ADDRESS,
  COPY_URL,
  WORKER_PERSON,
  requestAs,
  signedInState,
  stack,
  standIn,
  type Session,
} from "./helpers";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

type WatchState = { allowed: RegExp[]; problems: string[] };

type Options = {
  /** Pages start signed in as the worker's person. test.use({ signedIn: false }) starts them signed out. */
  signedIn: boolean;
};

type Fixtures = {
  /** Names a console error this test expects. Anything else fails it. */
  expectConsoleError: (pattern: RegExp) => void;
  /** Runs for every test, failing it on console errors and outside requests. */
  appChecks: WatchState;
  /** Skips the test in a project with no touch screen. */
  needsTouch: void;
};

const APP_URL = `http://127.0.0.1:${stack.webPort}`;

// One sign-in for the whole worker, through its stand-in for Supabase Auth. Each worker
// is a process of its own, so this module's copy is the worker's.
let workerSignIn: Promise<Session> | undefined;
const workerSession = () => (workerSignIn ??= standIn.signIn(WORKER_PERSON));

export const test = base.extend<Fixtures & Options>({
  baseURL: APP_URL,

  signedIn: [true, { option: true }],

  // The session sits where auth-js keeps it before the page loads, for the app and its copies,
  // so a page starts signed in the way it would after an earlier visit.
  storageState: async ({ signedIn }, use) => {
    await use(signedIn ? signedInState(await workerSession(), [APP_URL, COPY_URL, COPY_ADDRESS]) : undefined);
  },

  // The token goes on the test's own requests only. On the page's, it would hide a frontend
  // that forgot to send it.
  request: async ({ playwright, baseURL }, use) => {
    const context = await requestAs(playwright.request, await workerSession(), baseURL);
    await use(context);
    await context.dispose();
  },

  needsTouch: async ({ hasTouch }, use, testInfo) => {
    testInfo.skip(!hasTouch, "Needs a touch screen");
    await use();
  },

  expectConsoleError: async ({ appChecks }, use) => {
    await use((pattern) => appChecks.allowed.push(pattern));
  },

  appChecks: [
    async ({ page }, use) => {
      const watchState: WatchState = { allowed: [], problems: [] };
      const isAllowed = (text: string) => watchState.allowed.some((pattern) => pattern.test(text));

      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const where = message.location().url;
        const text = `${message.text()} ${where}`;
        if (!isAllowed(text)) watchState.problems.push(`Console error: ${text}`);
      });
      page.on("pageerror", (error) => {
        if (!isAllowed(error.message)) watchState.problems.push(`Page error: ${error.message}`);
      });
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (!["http:", "https:", "ws:", "wss:"].includes(url.protocol)) return;
        if (!LOCAL_HOSTS.has(url.hostname)) watchState.problems.push(`Left the computer: ${request.url()}`);
      });

      await use(watchState);

      expect(watchState.problems, "Console errors or outside requests").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
