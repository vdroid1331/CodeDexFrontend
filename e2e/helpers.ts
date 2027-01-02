import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";

import { expect, type Locator, type Page, test } from "@playwright/test";

export const MAIL_URL = process.env.E2E_MAIL_URL ?? "http://localhost:8025";
const PASSWORD = "only for this check";

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Again if needed: after many new accounts, the gateway asks to wait a moment. */
export const press = (page: Page, name: string, result: Locator) =>
  expect(async () => {
    if (await result.isVisible()) return;
    await button(page, name).click({ timeout: 1000 });
    await expect(result).toBeVisible({ timeout: 3000 });
  }).toPass({ intervals: [1000, 3000] });

/** One address may only make a few accounts an hour, and all tests come from the same one. */
const forgetAccounts = () => inContainer("redis", "sh", "-c", "redis-cli --scan --pattern 'auth:limit:*-ip:*' | xargs -r redis-cli del");

function newAccount() {
  forgetAccounts();
  const username = `e2e${Date.now()}${test.info().parallelIndex}`;
  return { username, email: `${username}@example.com`, password: PASSWORD };
}

/** A new user, who signs up and logs in on the pages. */
export async function signUp(page: Page) {
  const { username, email } = newAccount();
  await page.goto("/register");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(PASSWORD);
  await press(page, "Create account", page.getByRole("heading", { name: "Check your email" }));

  let link = "";
  await expect(async () => {
    const mail = await page.request.get(`${MAIL_URL}/view/latest.txt?query=to:${email}`);
    link = (await mail.text()).match(/\/verify-email#token=[\w-]+/)?.[0] ?? "";
    expect(link).not.toBe("");
  }).toPass();
  await page.goto(link);
  await press(page, "Create my account", page.getByRole("heading", { name: "Your account is ready" }));
  await page.getByRole("banner").getByRole("link", { name: "Log in" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await press(page, "Log in", page.getByRole("heading", { name: "Problems" }));
  return username;
}

// Runs in the container of the auth service, and prints the cookie of the login
const REGISTER = `
  const account = JSON.parse(process.argv[1]);
  const post = async (path, body) => {
    const response = await fetch("http://localhost:3004/api/v1/auth/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(path + ": " + response.status + " " + (await response.text()));
    return response;
  };
  (async () => {
    await post("register", account);
    let token;
    for (let i = 0; !token; i++) {
      if (i === 100) throw new Error("No email arrived");
      await new Promise((resolve) => setTimeout(resolve, 100));
      const mail = await fetch("http://mail:8025/view/latest.txt?query=to:" + account.email);
      token = (await mail.text()).match(/verify-email#token=([\\w-]+)/)?.[1];
    }
    await post("verify-email", { token });
    const login = await post("login", { email: account.email, password: account.password });
    console.log(login.headers.getSetCookie()[0].split(";")[0]);
  })();
`;

/** A new user, who is logged in. Without the gateway, which would let the tests wait for minutes after a few accounts. */
export async function register(page: Page) {
  const account = newAccount();
  const cookie = inContainer("auth", "node", "-e", REGISTER, JSON.stringify(account)).trim();
  const [name, value] = cookie.split(/=(.*)/s);
  const { hostname } = new URL(test.info().project.use.baseURL!);
  await page.context().addCookies([{ name, value: decodeURIComponent(value), domain: hostname, path: "/api/v1/auth", httpOnly: true, sameSite: "Lax" }]);
  // Any file will do that has no script
  await page.goto("/icon.svg");
  await page.evaluate((key) => localStorage.setItem(key, "1"), "codedex.signedIn"); // as src/api/session.ts does after a login
  await page.goto("/problems");
  await expect(page.getByRole("banner").getByRole("button", { name: /^Notifications/ })).toBeVisible();
  return account.username;
}

/** Where solutions are written. */
export const editor = (page: Page) => page.getByRole("region", { name: "Code", exact: true });

export async function write(page: Page, code: string) {
  await editor(page).locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  if (!code.includes("\n")) return page.keyboard.insertText(code);
  // Typed lines would get more indentation and brackets from the editor. This doesn't touch the real clipboard
  await page.evaluate((text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    document.activeElement?.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, code);
}

export const inDialog = (page: Page, name: string | RegExp) => page.getByRole("dialog").getByRole("button", { name });

/** Where docker compose finds the system. */
const INFRA = process.env.E2E_INFRA ?? "../codedex-infra";

/** What an authenticator app shows. */
function codeOf(secret: string) {
  const bits = [...secret.replace(/\s/g, "")].map((char) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(char).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac("sha1", key).update(step).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1000000).padStart(6, "0");
}

/** Runs something in a container. An error says what went wrong, but not the command, which can have a password in it. */
export function inContainer(...command: string[]) {
  const { status, stdout, stderr } = spawnSync("docker", ["compose", "exec", "-T", ...command], { cwd: INFRA, encoding: "utf8", maxBuffer: 50_000_000 });
  if (status !== 0) throw new Error(`A command in the container "${command[0]}" failed: ${stderr?.slice(-1000)}`);
  return stdout;
}

/** The first admin is made on the server, and needs two-factor login. */
export async function makeAdmin(page: Page, username: string) {
  inContainer("auth", "node", "dist/cli.js", "roles", `${username}@example.com`, "super-admin");
  await page.goto("/settings");
  await press(page, "Set up", page.locator("code"));
  const secret = await page.locator("code").innerText();
  // Each time with the current code, since an old one stays wrong
  await expect(async () => {
    if (await button(page, "I saved them").isVisible()) return;
    await page.getByLabel("Code").fill(codeOf(secret), { timeout: 1000 });
    await button(page, "Turn on").click({ timeout: 1000 });
    await expect(button(page, "I saved them")).toBeVisible({ timeout: 3000 });
  }).toPass({ intervals: [1000, 3000] });
  await button(page, "I saved them").click();
}
