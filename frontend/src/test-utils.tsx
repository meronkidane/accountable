import { GoTrueClient, type Session } from "@supabase/auth-js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { vi } from "vitest";

import { queryDefaults } from "./App";
import type { Recorded } from "./crm/queries";
import { connectAuth } from "./lib/auth";

export const META = {
  stages: [
    { key: "new", name: "New", probability: 5, open: true },
    { key: "qualified", name: "Qualified", probability: 20, open: true },
    { key: "proposal", name: "Proposal", probability: 40, open: true },
    { key: "negotiation", name: "Negotiation", probability: 70, open: true },
    { key: "won", name: "Won", probability: 100, open: false },
    { key: "lost", name: "Lost", probability: 0, open: false },
  ],
  statuses: ["lead", "qualified", "customer"],
  activity_types: ["note", "call", "email"],
};

/** A record from the sample data, never changed since. Midday, so it's the same date in any time zone. */
export const SAMPLE_RECORD: Recorded = {
  created_at: "2026-10-31T12:00:00Z",
  created_by_name: null,
  updated_at: "2026-10-31T12:00:00Z",
  updated_by_name: null,
};

/** A record Dana Reyes added on Oct 31 and Sam Carter last changed on Nov 2. */
export const CHANGED_RECORD: Recorded = {
  created_at: "2026-10-31T12:00:00Z",
  created_by_name: "Dana Reyes",
  updated_at: "2026-11-02T12:00:00Z",
  updated_by_name: "Sam Carter",
};

export type Call = { method: string; path: string; body: unknown };

type Handler = (body: unknown) => { status?: number; body: unknown };

/** Stands in for the backend. Keys are "METHOD /path". Returns the calls made. */
export function mockApi(routes: Record<string, unknown | Handler>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const path = url.replace(/^\/api/, "");
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const route = routes[`${method} ${path}`];
    if (route === undefined) {
      return new Response(JSON.stringify({ detail: "No route in the test" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      });
    }
    const answer = typeof route === "function" ? (route as Handler)(body) : { body: route };
    if (answer.status === 204) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(answer.body), {
      status: answer.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  });
  return calls;
}

export type Person = { id: string; email: string; displayName?: string };

export const DANA: Person = { id: "dana-id", email: "dana@example.com", displayName: "Dana Reyes" };

export const TEST_AUTH_URL = "http://supabase.test/auth/v1";

// The year 3000, so no fake clock a test sets can make the session run out and send auth-js to renew it.
const FAR_FUTURE_SECONDS = Date.UTC(3000, 0, 1) / 1000;

/** A session as Supabase hands it out, good for longer than any test runs, whatever the clock says. */
export function sessionFor({ id, email, displayName }: Person, token = `token-for-${id}`): Session {
  return {
    access_token: token,
    refresh_token: `refresh-for-${id}`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: FAR_FUTURE_SECONDS,
    user: {
      id,
      email,
      aud: "authenticated",
      role: "authenticated",
      app_metadata: { provider: "email" },
      user_metadata: displayName === undefined ? {} : { display_name: displayName },
      created_at: "2026-01-01T00:00:00Z",
    },
  };
}

let clients = 0;

/**
 * A real auth-js client with its own storage, starting signed in with this session, or signed out.
 * It reaches Supabase only through fetch, which the tests stub.
 */
export function testAuthClient(session: Session | null = sessionFor(DANA)) {
  clients += 1;
  const storageKey = `test-auth-${clients}`;
  const stored = new Map<string, string>();
  if (session) stored.set(storageKey, JSON.stringify(session));
  return new GoTrueClient({
    url: TEST_AUTH_URL,
    storageKey,
    storage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => void stored.set(key, value),
      removeItem: (key) => void stored.delete(key),
    },
    autoRefreshToken: false,
    detectSessionInUrl: false,
  });
}

/** Signs the app in as this person, or out with null, without reaching Supabase. */
export function signInForTests(session: Session | null = sessionFor(DANA)) {
  const client = testAuthClient(session);
  connectAuth(client);
  return client;
}

/** Stands in for every page but the one under test, and says where the app went. */
function ElsewherePage() {
  const location = useLocation();
  return <p data-testid="elsewhere">{location.pathname + location.search}</p>;
}

type RenderOptions = {
  /** The route pattern the ui sits at, such as "/deals/:id". Other addresses show ElsewherePage. */
  path?: string;
  /** The address to start at. */
  route?: string;
  /** Starts signed out. Signed in as Dana Reyes otherwise. */
  signedOut?: boolean;
};

export function renderApp(ui: ReactNode, { path, route = "/", signedOut = false }: RenderOptions = {}) {
  signInForTests(signedOut ? null : sessionFor(DANA));
  const client = new QueryClient({ defaultOptions: queryDefaults });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        {path === undefined ? (
          ui
        ) : (
          <Routes>
            <Route path={path} element={ui} />
            <Route path="*" element={<ElsewherePage />} />
          </Routes>
        )}
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

export function user() {
  // Radix sets pointer-events on the body while a dialog is open.
  return userEvent.setup({ pointerEventsCheck: 0 });
}

/** Makes local storage throw, as it does when a browser setting refuses it. */
export function refuseStorage(method: "getItem" | "setItem" | "removeItem") {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("The user denied access to storage", "SecurityError");
  });
}

/** Puts the page back in light mode with nothing remembered. */
export function forgetMode() {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Stands in for the device's light or dark setting, which jsdom leaves out. set() changes it, as the device would. */
export function fakeDevice(initial: "light" | "dark") {
  let dark = initial === "dark";
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    get matches() {
      return media === DARK_QUERY && dark;
    },
    addEventListener: (_type: "change", listener: (event: MediaQueryListEvent) => void) => {
      if (media === DARK_QUERY) listeners.add(listener);
    },
    removeEventListener: (_type: "change", listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    },
  }));
  return {
    set(next: "light" | "dark") {
      dark = next === "dark";
      for (const listener of listeners) listener({ matches: dark, media: DARK_QUERY } as MediaQueryListEvent);
    },
  };
}
