import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DANA, TEST_AUTH_URL, refuseStorage, sessionFor, signInForTests } from "../test-utils";
import {
  MISMATCH_MESSAGE,
  UNREACHABLE_MESSAGE,
  accessToken,
  authUrl,
  connectAuth,
  makeAuthClient,
  onSignedOut,
  signIn,
  storageWithFallback,
  signOut,
  useSession,
  useSignedInPerson,
} from "./auth";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** Stands in for Supabase Auth, answering each address with the reply given. */
function supabase(routes: Record<string, () => Response>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const route = `${init.method ?? "GET"} ${url.replace(TEST_AUTH_URL, "")}`;
    calls.push(route);
    const answer = routes[route];
    if (!answer) throw new Error(`No reply for ${route} in the test`);
    return answer();
  });
  return calls;
}

/** auth-js logs what these tests set out to cause, such as a refused renewal or a second app client. */
function quietAuthJs() {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
}

async function sessionNow(expected: ReturnType<typeof useSession>) {
  const { result } = renderHook(() => useSession());
  await waitFor(() => expect(result.current).toBe(expected));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("signing in", () => {
  it("starts unknown, then knows the stored session", async () => {
    signInForTests();
    const { result } = renderHook(() => useSession());
    expect(result.current).toBe("unknown");
    await waitFor(() => expect(result.current).toBe("signed-in"));
    expect(await accessToken()).toBe("token-for-dana-id");
  });

  it("signs in with an email and password", async () => {
    signInForTests(null);
    await sessionNow("signed-out");
    const calls = supabase({
      "POST /token?grant_type=password": () => json(200, sessionFor(DANA, "fresh-token")),
    });

    expect(await signIn("dana@example.com", "secret")).toBeNull();
    await sessionNow("signed-in");
    expect(await accessToken()).toBe("fresh-token");
    expect(calls).toEqual(["POST /token?grant_type=password"]);
  });

  it("says when the email and password don't match", async () => {
    signInForTests(null);
    supabase({
      "POST /token?grant_type=password": () =>
        json(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" }),
    });
    expect(await signIn("dana@example.com", "wrong")).toBe(MISMATCH_MESSAGE);
    await sessionNow("signed-out");
  });

  it("sends the publishable key to Supabase, as it refuses requests without one", async () => {
    quietAuthJs();
    connectAuth(makeAuthClient());
    const sent = vi.fn<typeof fetch>(async () => json(200, sessionFor(DANA)));
    vi.stubGlobal("fetch", sent);
    expect(await signIn("dana@example.com", "secret")).toBeNull();
    const [url, init] = sent.mock.calls[0];
    expect(url).toBe(`${import.meta.env.SUPABASE_URL}/auth/v1/token?grant_type=password`);
    expect(init?.headers).toMatchObject({ apikey: import.meta.env.SUPABASE_PUBLISHABLE_KEY });
  });

  it("signs in at the page's own address when the bundle says same-origin, as the Wi-Fi option builds it", () => {
    expect(authUrl("same-origin", "http://192.168.1.20:5173")).toBe("http://192.168.1.20:5173/auth/v1");
    expect(authUrl("same-origin")).toBe(`${window.location.origin}/auth/v1`);
    expect(authUrl("https://project.supabase.co", "http://192.168.1.20:5173")).toBe(
      "https://project.supabase.co/auth/v1",
    );
  });

  it("says Supabase can't be reached when it fails", async () => {
    signInForTests(null);
    supabase({ "POST /token?grant_type=password": () => json(503, { msg: "Service unavailable" }) });
    expect(await signIn("dana@example.com", "secret")).toBe(UNREACHABLE_MESSAGE);
  });

  it("says when Supabase can't be reached", async () => {
    signInForTests(null);
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await signIn("dana@example.com", "secret")).toBe(UNREACHABLE_MESSAGE);
    await sessionNow("signed-out");
  });
});

describe("the session ending", () => {
  it("ends when the person signs out, even if Supabase can't be reached", async () => {
    signInForTests();
    await sessionNow("signed-in");
    const ended = vi.fn();
    const stop = onSignedOut(ended);
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });

    await signOut();
    await sessionNow("signed-out");
    expect(ended).toHaveBeenCalledOnce();
    expect(await accessToken()).toBeNull();
    stop();
  });

  it("ends when Supabase refuses to renew it", async () => {
    const expired = { ...sessionFor(DANA), expires_at: Math.floor(Date.now() / 1000) - 60 };
    supabase({
      "POST /token?grant_type=refresh_token": () =>
        json(400, {
          code: "refresh_token_not_found",
          error_code: "refresh_token_not_found",
          msg: "Invalid Refresh Token",
        }),
    });
    const ended = vi.fn();
    const stop = onSignedOut(ended);
    quietAuthJs();

    signInForTests(expired);
    await sessionNow("signed-out");
    expect(await accessToken()).toBeNull();
    expect(ended).toHaveBeenCalled();
    stop();
  });
});

describe("the signed-in person", () => {
  it("is shown by display name", async () => {
    signInForTests();
    const { result } = renderHook(() => useSignedInPerson());
    await waitFor(() => expect(result.current).toEqual({ name: "Dana Reyes", email: "dana@example.com" }));
  });

  it("falls back to the email without a display name", async () => {
    signInForTests(sessionFor({ id: "sam-id", email: "sam@example.com" }));
    const { result } = renderHook(() => useSignedInPerson());
    await waitFor(() => expect(result.current).toEqual({ name: "sam@example.com", email: "sam@example.com" }));
  });

  it("is nobody when signed out", async () => {
    signInForTests(null);
    await sessionNow("signed-out");
    const { result } = renderHook(() => useSignedInPerson());
    expect(result.current).toBeNull();
  });
});

describe("when the browser refuses storage", () => {
  it("still signs in for as long as the page is open", async () => {
    quietAuthJs();
    refuseStorage("getItem");
    refuseStorage("setItem");
    connectAuth(makeAuthClient());
    vi.stubGlobal("fetch", async () => json(200, sessionFor(DANA, "kept-in-memory")));

    expect(await signIn("dana@example.com", "secret")).toBeNull();
    await sessionNow("signed-in");
    expect(await accessToken()).toBe("kept-in-memory");
  });

  it("keeps what it can't store in memory, and uses local storage again once it can", () => {
    const storage = storageWithFallback();
    refuseStorage("setItem");
    storage.setItem("key", "in memory");
    expect(storage.getItem("key")).toBe("in memory");
    vi.restoreAllMocks();

    storage.setItem("key", "stored");
    expect(localStorage.getItem("key")).toBe("stored");
    expect(storage.getItem("key")).toBe("stored");
    storage.removeItem("key");
    expect(storage.getItem("key")).toBeNull();
  });

  it("forgets a session that was only in memory", () => {
    const storage = storageWithFallback();
    refuseStorage("setItem");
    refuseStorage("removeItem");
    storage.setItem("key", "in memory");
    storage.removeItem("key");
    expect(storage.getItem("key")).toBeNull();
  });
});
