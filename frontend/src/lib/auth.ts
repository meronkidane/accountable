import { GoTrueClient, isAuthApiError, type Session, type SupportedStorage } from "@supabase/auth-js";
import { useSyncExternalStore } from "react";

import { shownName } from "./people";

declare global {
  // The only two settings vite.config.ts lets into the bundle.
  interface ImportMetaEnv {
    readonly SUPABASE_URL: string;
    readonly SUPABASE_PUBLISHABLE_KEY: string;
  }
}

/** Where the session is kept in the browser's local storage. The end-to-end tests sign in by writing it. */
export const STORAGE_KEY = "accountable-auth";

export type AuthClient = Pick<GoTrueClient, "getSession" | "onAuthStateChange" | "signInWithPassword" | "signOut">;

export type SessionState = "unknown" | "signed-in" | "signed-out";

export const MISMATCH_MESSAGE = "That email and password don't match.";
export const UNREACHABLE_MESSAGE = "Can't reach the sign-in service. Check your internet connection.";

/**
 * Local storage, or memory for any step the browser refuses, so someone whose browser
 * refuses storage can still sign in. They stay signed in only until the tab closes or reloads.
 */
export function storageWithFallback(): SupportedStorage {
  const memory = new Map<string, string>();
  function attempt<T>(step: () => T, otherwise: () => T): T {
    try {
      return step();
    } catch {
      return otherwise();
    }
  }
  return {
    getItem: (key) =>
      attempt(
        () => memory.get(key) ?? localStorage.getItem(key),
        () => memory.get(key) ?? null,
      ),
    setItem: (key, value) =>
      attempt(
        () => {
          localStorage.setItem(key, value);
          memory.delete(key);
        },
        () => void memory.set(key, value),
      ),
    removeItem: (key) => {
      memory.delete(key);
      attempt(
        () => localStorage.removeItem(key),
        () => undefined,
      );
    },
  };
}

/**
 * Where sign-in goes. npm run dev:local -- --wifi builds the bundle with "same-origin", so a phone
 * signs in through whichever of the computer's addresses it opened, and Vite passes it on.
 */
export function authUrl(supabaseUrl: string, origin = window.location.origin) {
  return `${supabaseUrl === "same-origin" ? origin : supabaseUrl}/auth/v1`;
}

export function makeAuthClient(): AuthClient {
  return new GoTrueClient({
    url: authUrl(import.meta.env.SUPABASE_URL),
    headers: { apikey: import.meta.env.SUPABASE_PUBLISHABLE_KEY },
    storageKey: STORAGE_KEY,
    storage: storageWithFallback(),
    // Accountable has no sign-in links or redirects to pick a session up from.
    detectSessionInUrl: false,
  });
}

// undefined until auth-js has read the stored session, which it does asynchronously.
let session: Session | null | undefined;
let client: AuthClient | undefined;
let stopFollowing = () => {};
const sessionListeners = new Set<() => void>();
const signedOutListeners = new Set<() => void>();

function setSession(next: Session | null) {
  session = next;
  sessionListeners.forEach((listener) => listener());
}

/** Starts using this client for signing in. The app uses Supabase's, and the unit tests a client of their own. */
export function connectAuth(next: AuthClient) {
  stopFollowing();
  client = next;
  session = undefined;
  // auth-js runs this under its own lock, so it must never wait on auth-js itself.
  const { data } = next.onAuthStateChange((event, nextSession) => {
    setSession(nextSession);
    if (event === "SIGNED_OUT") signedOutListeners.forEach((listener) => listener());
  });
  stopFollowing = () => data.subscription.unsubscribe();
  sessionListeners.forEach((listener) => listener());
}

function authClient(): AuthClient {
  if (!client) connectAuth(makeAuthClient());
  return client!;
}

function subscribe(listener: () => void) {
  authClient();
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

function sessionState(): SessionState {
  if (session === undefined) return "unknown";
  return session ? "signed-in" : "signed-out";
}

export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, sessionState);
}

/** The signed-in person's name, worked out as the backend does, and email. Null when signed out. */
export function useSignedInPerson(): { name: string; email: string } | null {
  const user = useSyncExternalStore(subscribe, () => session?.user ?? null);
  if (!user) return null;
  const email = user.email ?? "";
  return { name: shownName(user.user_metadata, email), email };
}

/** A current token, renewed first if it has run out. Null when signed out. */
export async function accessToken(): Promise<string | null> {
  const { data } = await authClient().getSession();
  return data.session?.access_token ?? null;
}

/** Signs in, and returns what to tell the person if it didn't work. */
export async function signIn(email: string, password: string): Promise<string | null> {
  try {
    const { error } = await authClient().signInWithPassword({ email, password });
    if (!error) return null;
    // Supabase answers a wrong email or password with a 400. Anything else means it couldn't be reached.
    return isAuthApiError(error) && error.status === 400 ? MISMATCH_MESSAGE : UNREACHABLE_MESSAGE;
  } catch {
    return UNREACHABLE_MESSAGE;
  }
}

/** Forgets the session in this browser. It doesn't wait on Supabase, so it works offline too. */
export async function signOut(): Promise<void> {
  await authClient().signOut({ scope: "local" });
}

/** Runs whenever the session ends: signing out, or a renewal Supabase refused. */
export function onSignedOut(listener: () => void) {
  signedOutListeners.add(listener);
  return () => {
    signedOutListeners.delete(listener);
  };
}
