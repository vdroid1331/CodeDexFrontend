import { execFileSync } from "node:child_process";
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

/** A new user, who is logged in. */
export async function register(page: Page) {
  // One address may only make a few accounts an hour, and all tests come from the same one
  inContainer("redis", "sh", "-c", "redis-cli --scan --pattern 'auth:limit:*-ip:*' | xargs -r redis-cli del");
  // Waiting for the gateway shouldn't take the time of the test, however long it is
  const { timeout } = test.info();
  const start = Date.now();
  test.setTimeout(timeout + 240_000);
  const username = `e2e${Date.now()}${test.info().parallelIndex}`;
  const email = `${username}@example.com`;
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
  test.setTimeout(timeout + Date.now() - start);
  return username;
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

/** Runs something in a container. */
export const inContainer = (...command: string[]) => execFileSync("docker", ["compose", "exec", "-T", ...command], { cwd: INFRA, encoding: "utf8" });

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
