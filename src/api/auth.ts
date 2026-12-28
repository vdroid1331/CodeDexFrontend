import type { LoginSession, OAuthProvider, SignedIn, TwoFactorChallenge } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { AUTH_SERVICE_URL } from "./config";
import { send } from "./http";
import { refresh, sendAsUser, signIn } from "./session";

const url = (path: string) => `${AUTH_SERVICE_URL}/api/v1/auth${path}`;
const post = (path: string, body: unknown) => send(url(path), { body, credentials: "include" });

/** Returns the challenge if a code is needed too. */
export async function logIn(email: string, password: string): Promise<string | null> {
  const { data }: { data: SignedIn | TwoFactorChallenge } = await post("/login", { email, password });
  if ("challenge" in data) return data.challenge;
  signIn(data);
  return null;
}

export async function logInWithCode(challenge: string, code: string) {
  signIn((await post("/2fa/verify", { challenge, code })).data);
}

export const register = (account: { email: string; username: string; password: string }) => post("/register", account);
export const verifyEmail = (token: string, username?: string) => post("/verify-email", { token, username });
export const forgotPassword = (email: string) => post("/password/forgot", { email });
export const resetPassword = (token: string, password: string) => post("/password/reset", { token, password });

export const fetchProviders = async (): Promise<OAuthProvider[]> => (await send(url("/oauth"))).data;
/** A page to open, not to fetch. */
export const providerUrl = (provider: OAuthProvider, next: string) => url(`/oauth/${provider}?next=${encodeURIComponent(next)}`);

export async function fetchSessions(page: number): Promise<{ sessions: LoginSession[]; pagination: PageInfo }> {
  const { data, pagination } = await sendAsUser(url(`/sessions?page=${page}&limit=10`));
  return { sessions: data, pagination };
}
export const endSession = (id: string) => sendAsUser(url(`/sessions/${id}`), { method: "DELETE" });

export const prepareTwoFactor = async (): Promise<{ secret: string; uri: string }> =>
  (await sendAsUser(url("/2fa/enable"), { method: "POST" })).data;

/** Returns the recovery codes. */
export async function confirmTwoFactor(code: string): Promise<string[]> {
  const { data } = await sendAsUser(url("/2fa/confirm"), { body: { code } });
  await refresh(); // roles that need it work from now on
  return data.recoveryCodes;
}

export async function disableTwoFactor(code: string) {
  await sendAsUser(url("/2fa/disable"), { body: { code } });
  await refresh();
}
