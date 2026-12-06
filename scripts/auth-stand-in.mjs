// A local stand-in for Supabase Auth, for npm run dev:local and the end-to-end tests.
// It answers the routes @supabase/auth-js uses, with Supabase's reply shapes, so the
// app signs in exactly as it does against Supabase, with no internet connection.
// Node built-ins only, like the other scripts that run before npm install.

import { createHash, generateKeyPairSync, randomBytes, randomUUID, sign, verify } from "node:crypto";
import http from "node:http";

/** The account npm run dev:local prints. It works only with the stand-in. */
export const TEST_ACCOUNT = { email: "test@accountable.example", password: "accountable-local", name: "Test Person" };

/** The publishable key the stand-in expects when none is given. Not a secret. */
export const STAND_IN_PUBLISHABLE_KEY = "stand-in-publishable-key";

const HOUR_SECONDS = 3600;
// auth-js reads error codes from the body only when the reply says it's this version or later.
const API_VERSION = "2024-01-01";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
  "Access-Control-Expose-Headers": "x-supabase-api-version",
};

class Refusal extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const base64url = (data) => Buffer.from(data).toString("base64url");
const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Signs claims as an ES256 JWT with a key made when the stand-in starts. */
function makeSigner() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = publicKey.export({ format: "jwk" });
  const kid = createHash("sha256").update(jwk.x).update(jwk.y).digest("base64url").slice(0, 16);
  return {
    jwks: { keys: [{ ...jwk, kid, alg: "ES256", use: "sig", key_ops: ["verify"], ext: true }] },
    sign(claims) {
      const header = base64url(JSON.stringify({ alg: "ES256", kid, typ: "JWT" }));
      const payload = base64url(JSON.stringify(claims));
      const signature = sign("sha256", Buffer.from(`${header}.${payload}`), {
        key: privateKey,
        dsaEncoding: "ieee-p1363",
      });
      return `${header}.${payload}.${base64url(signature)}`;
    },
    /** The claims of a token it signed, or null for anything else. */
    claims(token) {
      const [header, payload, signature] = token.split(".");
      if (!header || !payload || !signature) return null;
      const signed = Buffer.from(`${header}.${payload}`);
      const options = { key: publicKey, dsaEncoding: "ieee-p1363" };
      try {
        if (!verify("sha256", signed, options, Buffer.from(signature, "base64url"))) return null;
        return JSON.parse(Buffer.from(payload, "base64url").toString());
      } catch {
        return null;
      }
    },
  };
}

function metadataFor(name) {
  return name ? { display_name: name, email_verified: true } : { email_verified: true };
}

/** What Supabase calls a user, as GET /auth/v1/user and the sign-in replies carry it. */
function userReply(person) {
  return {
    id: person.id,
    aud: "authenticated",
    role: "authenticated",
    email: person.email,
    email_confirmed_at: person.createdAt,
    phone: "",
    confirmed_at: person.createdAt,
    last_sign_in_at: person.lastSignInAt ?? person.createdAt,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: metadataFor(person.name),
    identities: [],
    created_at: person.createdAt,
    updated_at: person.updatedAt,
    is_anonymous: false,
  };
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let text = "";
    request.on("data", (chunk) => (text += chunk));
    request.on("end", () => {
      try {
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Refusal(400, "bad_json", "Could not parse request body as JSON"));
      }
    });
    request.on("error", reject);
  });
}

function send(response, status, body) {
  const headers = { ...CORS_HEADERS, "X-Supabase-Api-Version": API_VERSION };
  if (body === undefined) {
    response.writeHead(status, headers).end();
    return;
  }
  response.writeHead(status, { ...headers, "Content-Type": "application/json" }).end(JSON.stringify(body));
}

function makeAuth({ url, signer }) {
  const people = new Map(); // by email
  const sessions = new Map(); // by session id: { personId, refreshTokens }

  const personById = (id) => [...people.values()].find((person) => person.id === id);

  function savePerson({ email, password, name = null, token_lifetime: lifetime }) {
    if (typeof email !== "string" || !email) throw new Refusal(400, "validation_failed", "An email is needed.");
    const key = email.toLowerCase();
    const now = new Date().toISOString();
    const existing = people.get(key);
    const person = existing ?? { id: randomUUID(), email: key, createdAt: now, tokenLifetime: HOUR_SECONDS };
    if (password !== undefined) person.password = password;
    if (!existing || name !== undefined) person.name = name;
    if (lifetime !== undefined) person.tokenLifetime = lifetime;
    person.updatedAt = now;
    if (!person.password) throw new Refusal(400, "validation_failed", "A new person needs a password.");
    people.set(key, person);
    return userReply(person);
  }

  function removePerson({ email }) {
    const person = people.get(String(email).toLowerCase());
    if (!person) throw new Refusal(404, "user_not_found", "User not found");
    people.delete(person.email);
    for (const [id, session] of sessions) if (session.personId === person.id) sessions.delete(id);
  }

  /** A new access token and refresh token for a session, as Supabase replies to both grants. */
  function issue(person, sessionId) {
    const issuedAt = nowSeconds();
    const expiresAt = issuedAt + person.tokenLifetime;
    const accessToken = signer.sign({
      iss: `${url}/auth/v1`,
      sub: person.id,
      aud: "authenticated",
      exp: expiresAt,
      iat: issuedAt,
      email: person.email,
      phone: "",
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: metadataFor(person.name),
      role: "authenticated",
      aal: "aal1",
      amr: [{ method: "password", timestamp: issuedAt }],
      session_id: sessionId,
      is_anonymous: false,
    });
    const refreshToken = randomBytes(9).toString("base64url");
    sessions.get(sessionId).refreshTokens.add(refreshToken);
    return {
      access_token: accessToken,
      token_type: "bearer",
      expires_in: person.tokenLifetime,
      expires_at: expiresAt,
      refresh_token: refreshToken,
      user: userReply(person),
    };
  }

  function signInWithPassword({ email, password }) {
    const person = people.get(String(email ?? "").toLowerCase());
    if (!person || person.password !== password) {
      throw new Refusal(400, "invalid_credentials", "Invalid login credentials");
    }
    person.lastSignInAt = new Date().toISOString();
    const sessionId = randomUUID();
    sessions.set(sessionId, { personId: person.id, refreshTokens: new Set() });
    return issue(person, sessionId);
  }

  // Unlike Supabase, an old refresh token keeps working until its session ends, so
  // pages started from one stored session can't spoil it for each other.
  function renew({ refresh_token: refreshToken }) {
    for (const [sessionId, session] of sessions) {
      if (session.refreshTokens.has(refreshToken)) return issue(personById(session.personId), sessionId);
    }
    throw new Refusal(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
  }

  /** The claims of a bearer token this stand-in signed and that hasn't expired. */
  function claimsFrom(request) {
    const token = /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1];
    if (!token) throw new Refusal(401, "no_authorization", "This endpoint requires a valid Bearer token");
    const claims = signer.claims(token);
    if (!claims || claims.exp <= nowSeconds()) throw new Refusal(403, "bad_jwt", "invalid JWT");
    return claims;
  }

  function currentUser(request) {
    const person = personById(claimsFrom(request).sub);
    if (!person) throw new Refusal(403, "user_not_found", "User from sub claim in JWT does not exist");
    return userReply(person);
  }

  function signOut(request, scope) {
    const claims = claimsFrom(request);
    for (const [id, session] of sessions) {
      if (session.personId !== claims.sub) continue;
      const isThisOne = id === claims.session_id;
      if (scope === "global" || (scope === "local" && isThisOne) || (scope === "others" && !isThisOne)) {
        sessions.delete(id);
      }
    }
  }

  return { savePerson, removePerson, signInWithPassword, renew, currentUser, signOut };
}

export async function startStandIn({
  port = 0,
  host = "127.0.0.1",
  publishableKey = STAND_IN_PUBLISHABLE_KEY,
  people = [TEST_ACCOUNT],
} = {}) {
  const signer = makeSigner();
  const server = http.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  const url = `http://${host}:${server.address().port}`;
  const auth = makeAuth({ url, signer });
  for (const person of people) auth.savePerson(person);

  // Supabase refuses any Auth request without the project's key, except for its keys.
  function checkKey(request) {
    if (request.headers.apikey !== publishableKey) {
      throw new Refusal(401, "no_api_key", "No API key found in request, or it isn't this project's");
    }
  }

  const routes = {
    "GET /auth/v1/.well-known/jwks.json": () => signer.jwks,
    "POST /auth/v1/token": async (request, address) => {
      checkKey(request);
      const grant = address.searchParams.get("grant_type");
      const body = await readBody(request);
      if (grant === "password") return auth.signInWithPassword(body);
      if (grant === "refresh_token") return auth.renew(body);
      throw new Refusal(400, "validation_failed", `Unsupported grant type ${grant}`);
    },
    "GET /auth/v1/user": (request) => {
      checkKey(request);
      return auth.currentUser(request);
    },
    "POST /auth/v1/logout": (request, address) => {
      checkKey(request);
      auth.signOut(request, address.searchParams.get("scope") ?? "global");
    },
    "POST /stand-in/users": async (request) => auth.savePerson(await readBody(request)),
    "POST /stand-in/remove": async (request) => {
      auth.removePerson(await readBody(request));
    },
  };

  server.on("request", async (request, response) => {
    if (request.method === "OPTIONS") return send(response, 204);
    const address = new URL(request.url, url);
    const route = routes[`${request.method} ${address.pathname}`];
    try {
      if (!route) throw new Refusal(404, "not_found", "Not found");
      const reply = await route(request, address);
      send(response, reply === undefined ? 204 : 200, reply);
    } catch (error) {
      if (error instanceof Refusal) send(response, error.status, { code: error.code, message: error.message });
      else send(response, 500, { code: "unexpected_failure", message: String(error) });
    }
  });

  return {
    url,
    publishableKey,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  };
}
