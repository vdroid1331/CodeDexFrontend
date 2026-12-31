// Who is logged in. The access token is only kept in memory, where it is gone after a reload.
// The refresh token is in a cookie that scripts can't read, and gets us a new access token.
import type { CurrentUser, SignedIn } from "codedex-shared/contracts";
import { useSyncExternalStore } from "react";

import { AUTH_SERVICE_URL } from "./config";
import { ApiError, type Options, send } from "./http";

/** Set while there should be a cookie, so that guests don't ask for a token on every page. */
const HINT_KEY = "codedex.signedIn";
const RENEW_BEFORE_MS = 30 * 1000;

type Session = { accessToken: string; expiresAt: number };

/** Undefined until we know. */
let user: CurrentUser | null | undefined;
let session: Session | null = null;
const listeners = new Set<() => void>();

function readHint() {
  try {
    return localStorage.getItem(HINT_KEY) !== null;
  } catch {
    return true; // storage is blocked, so ask
  }
}

function writeHint(isSignedIn: boolean) {
  try {
    if (!isSignedIn) localStorage.removeItem(HINT_KEY);
    else if (!readHint()) localStorage.setItem(HINT_KEY, "1");
  } catch {
    // See above
  }
}

function change(nextUser: CurrentUser | null, nextSession: Session | null) {
  user = nextUser;
  session = nextSession;
  listeners.forEach((listener) => listener());
}

/** Calls back when it is somebody else, but not when we only find out who it is. */
export function onOtherUser(callback: () => void) {
  let last = user;
  listeners.add(() => {
    if (last !== undefined && last?.id !== user?.id) callback();
    last = user;
  });
}

export function signIn({ accessToken, expiresIn, user }: SignedIn) {
  writeHint(true);
  change(user, { accessToken, expiresAt: Date.now() + expiresIn * 1000 });
}

function forget() {
  writeHint(false);
  change(null, null);
}

const authUrl = (path: string) => `${AUTH_SERVICE_URL}/api/v1/auth${path}`;

async function requestToken(): Promise<string | null> {
  try {
    const { data } = await send(authUrl("/refresh"), { method: "POST", credentials: "include" });
    signIn(data);
    return data.accessToken;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      forget();
      return null;
    }
    // The service can't be reached. The cookie may still be good, so the next request tries again
    if (user === undefined) change(null, null);
    throw error;
  }
}

let refreshing: Promise<string | null> | null = null;

/** Gets a new access token. Requests at the same time share it, because every refresh token works once. */
export function refresh() {
  refreshing ??= requestToken().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function getAccessToken(): Promise<string | null> {
  if (session && session.expiresAt - Date.now() > RENEW_BEFORE_MS) return session.accessToken;
  if (readHint()) return refresh();
  if (user !== null) forget();
  return null;
}

/** As the user who is logged in. If the token was taken back, for example after a new role, tries again with a new one. */
export async function sendAsUser(url: string, options: Options = {}) {
  const token = await getAccessToken();
  try {
    return await send(url, { ...options, token });
  } catch (error) {
    if (!token || !(error instanceof ApiError) || error.status !== 401) throw error;
    // Another request may have done it already
    const newToken = session && session.accessToken !== token ? session.accessToken : await refresh();
    return send(url, { ...options, token: newToken });
  }
}

export async function logOut() {
  await send(authUrl("/logout"), { method: "POST", credentials: "include" });
  forget();
}

// Logging in or out in another tab
window.addEventListener("storage", ({ key, newValue }) => {
  if (key !== HINT_KEY) return;
  if (newValue === null) change(null, null);
  else refresh().catch(() => {});
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (user === undefined) getAccessToken().catch(() => {});
  return () => {
    listeners.delete(listener);
  };
}

/** The user who is logged in, null for guests, or undefined while that is not known yet. */
export const useUser = () => useSyncExternalStore(subscribe, () => user);
