// Driven by the real GoTrueClient, the same client the browser uses, so a reply shape
// the stand-in gets wrong fails here rather than only against Supabase.

import { GoTrueClient } from "@supabase/auth-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { STAND_IN_PUBLISHABLE_KEY, TEST_ACCOUNT, startStandIn } from "./auth-stand-in.mjs";

let standIn;
let count = 0;

beforeAll(async () => {
  standIn = await startStandIn();
});

afterAll(() => standIn.close());

function memoryStorage() {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

function client(apikey = STAND_IN_PUBLISHABLE_KEY) {
  count += 1;
  return new GoTrueClient({
    // One key each, as separate browsers would have, so auth-js doesn't warn about sharing one.
    storageKey: `stand-in-test-${count}`,
    url: `${standIn.url}/auth/v1`,
    headers: { apikey },
    storage: memoryStorage(),
    autoRefreshToken: false,
    persistSession: true,
    detectSessionInUrl: false,
  });
}

async function standInPost(route, body) {
  const reply = await fetch(`${standIn.url}/stand-in/${route}`, { method: "POST", body: JSON.stringify(body) });
  expect(reply.ok).toBe(true);
}

/** A person of the test's own, so tests can't disturb each other. */
async function addPerson(values = {}) {
  count += 1;
  const person = { email: `person-${count}@accountable.example`, password: `password-${count}`, ...values };
  await standInPost("users", person);
  return person;
}

async function signedIn(values) {
  const person = await addPerson(values);
  const auth = client();
  const { data, error } = await auth.signInWithPassword({ email: person.email, password: person.password });
  expect(error).toBeNull();
  return { person, auth, session: data.session };
}

describe("signing in with a password", () => {
  it("signs in the test account and gives a session with the person in it", async () => {
    const auth = client();
    const { data, error } = await auth.signInWithPassword(TEST_ACCOUNT);
    expect(error).toBeNull();
    expect(data.user.email).toBe(TEST_ACCOUNT.email);
    expect(data.user.user_metadata.display_name).toBe(TEST_ACCOUNT.name);
    expect((await auth.getSession()).data.session.access_token).toBe(data.session.access_token);
    expect((await auth.getUser()).data.user.id).toBe(data.user.id);
  });

  it("matches the email in any case", async () => {
    const person = await addPerson();
    const { error } = await client().signInWithPassword({
      email: person.email.toUpperCase(),
      password: person.password,
    });
    expect(error).toBeNull();
  });

  it("refuses a wrong password or an unknown email as Supabase does", async () => {
    const person = await addPerson();
    for (const credentials of [
      { email: person.email, password: "wrong" },
      { email: "nobody@accountable.example", password: person.password },
    ]) {
      const { data, error } = await client().signInWithPassword(credentials);
      expect(data.session).toBeNull();
      expect(error).toMatchObject({ status: 400, code: "invalid_credentials" });
    }
  });

  it("refuses a request without the publishable key", async () => {
    const { error } = await client("another-key").signInWithPassword(TEST_ACCOUNT);
    expect(error.status).toBe(401);
  });
});

describe("the token", () => {
  it("verifies against the published keys and carries what the backend reads", async () => {
    const { auth, person, session } = await signedIn({ name: "Dana Reyes" });
    const { data, error } = await auth.getClaims(session.access_token);
    expect(error).toBeNull();
    expect(data.header).toMatchObject({ alg: "ES256" });
    expect(data.claims).toMatchObject({
      sub: session.user.id,
      email: person.email,
      aud: "authenticated",
      role: "authenticated",
      is_anonymous: false,
      user_metadata: { display_name: "Dana Reyes" },
    });
  });

  it("fails to verify once it's been tampered with", async () => {
    const { auth, session } = await signedIn();
    const [header, payload, signature] = session.access_token.split(".");
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
    const forged = Buffer.from(JSON.stringify({ ...claims, sub: "someone-else" })).toString("base64url");
    const { error } = await auth.getClaims(`${header}.${forged}.${signature}`);
    expect(error).not.toBeNull();
  });

  it("carries no display name for someone without one", async () => {
    const { auth, session } = await signedIn();
    const { data } = await auth.getClaims(session.access_token);
    expect(data.claims.user_metadata.display_name).toBeUndefined();
  });

  it("is published at Supabase's address for its keys, with the fields a JWK client needs", async () => {
    const keys = await (await fetch(`${standIn.url}/auth/v1/.well-known/jwks.json`)).json();
    expect(keys.keys).toHaveLength(1);
    expect(keys.keys[0]).toMatchObject({ kty: "EC", crv: "P-256", alg: "ES256", use: "sig" });
    expect(keys.keys[0].kid).toEqual(expect.any(String));
    expect(keys.keys[0].d).toBeUndefined();
  });
});

describe("renewal", () => {
  it("renews a session whose token is about to expire", async () => {
    const { auth, session } = await signedIn({ token_lifetime: 30 });
    // auth-js renews anything that expires within 90 seconds as soon as it's asked for it.
    const renewed = (await auth.getSession()).data.session;
    expect(renewed.access_token).not.toBe(session.access_token);
    expect(renewed.refresh_token).not.toBe(session.refresh_token);
    expect((await auth.getClaims(renewed.access_token)).error).toBeNull();
  });

  it("puts a new display name in the token at the next renewal", async () => {
    const { auth, person } = await signedIn({ name: "Old Name" });
    await standInPost("users", { email: person.email, name: "New Name" });
    const { data } = await auth.refreshSession();
    expect(data.user.user_metadata.display_name).toBe("New Name");
    const { data: claims } = await auth.getClaims(data.session.access_token);
    expect(claims.claims.user_metadata.display_name).toBe("New Name");
  });

  it("fails for someone who has been removed, which ends their session once the token has expired", async () => {
    const { auth, person, session } = await signedIn({ token_lifetime: 30 });
    const events = [];
    auth.onAuthStateChange((event) => events.push(event));
    await standInPost("remove", { email: person.email });
    // auth-js logs the refusal this test expects, as a warning for a dead refresh token.
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});

    // auth-js keeps a session whose renewal failed for as long as its token still works.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 31_000);
    expect((await auth.getSession()).data.session).toBeNull();
    vi.useRealTimers();
    expect(events).toContain("SIGNED_OUT");
    const { error } = await client().refreshSession({ refresh_token: session.refresh_token });
    expect(error).toMatchObject({ status: 400, code: "refresh_token_not_found" });

    const again = await client().signInWithPassword({ email: person.email, password: person.password });
    expect(again.error).toMatchObject({ code: "invalid_credentials" });
  });

  it("refuses the user of a removed person's token that hasn't expired yet", async () => {
    const { auth, person, session } = await signedIn();
    await standInPost("remove", { email: person.email });
    const { error } = await auth.getUser(session.access_token);
    expect(error).not.toBeNull();
  });
});

describe("signing out", () => {
  it("ends the session, so its refresh token no longer renews", async () => {
    const { auth, session } = await signedIn();
    expect((await auth.signOut()).error).toBeNull();
    expect((await auth.getSession()).data.session).toBeNull();

    const other = client();
    const { error } = await other.refreshSession({ refresh_token: session.refresh_token });
    expect(error).toMatchObject({ code: "refresh_token_not_found" });
  });

  it("leaves the person's other sessions alone when signing out only here", async () => {
    const { person, auth: here } = await signedIn();
    const elsewhere = client();
    await elsewhere.signInWithPassword({ email: person.email, password: person.password });

    await here.signOut({ scope: "local" });
    expect((await elsewhere.refreshSession()).error).toBeNull();
  });
});

describe("the stand-in's own routes", () => {
  it("lets a browser on another local port call it", async () => {
    const reply = await fetch(`${standIn.url}/auth/v1/token?grant_type=password`, {
      method: "OPTIONS",
      headers: { Origin: "http://127.0.0.1:5200", "Access-Control-Request-Method": "POST" },
    });
    expect(reply.status).toBe(204);
    expect(reply.headers.get("access-control-allow-origin")).toBe("*");
    expect(reply.headers.get("access-control-allow-headers")).toContain("apikey");
  });

  it("refuses a new person without a password, and removing someone unknown", async () => {
    const add = await fetch(`${standIn.url}/stand-in/users`, {
      method: "POST",
      body: JSON.stringify({ email: "nopassword@accountable.example" }),
    });
    expect(add.status).toBe(400);
    const remove = await fetch(`${standIn.url}/stand-in/remove`, {
      method: "POST",
      body: JSON.stringify({ email: "unknown@accountable.example" }),
    });
    expect(remove.status).toBe(404);
  });

  it("answers an unknown address with a 404", async () => {
    expect((await fetch(`${standIn.url}/auth/v1/signup`, { method: "POST" })).status).toBe(404);
  });
});
