import { expect, type Locator, type Page, test } from "@playwright/test";

const MAIL_URL = process.env.E2E_MAIL_URL ?? "http://localhost:8025";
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
  return username;
}

/** Where solutions are written. */
export const editor = (page: Page) => page.getByRole("region", { name: "Code", exact: true });

export async function write(page: Page, code: string) {
  await editor(page).locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

