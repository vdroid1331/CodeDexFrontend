import { expect, type Page, test } from "@playwright/test";

import { button, inContainer, register } from "./helpers";

/** The solution isn't in any answer of the API, so it comes from the files of the service. */
const solution = (): Record<string, string> =>
  JSON.parse(inContainer("problem", "node", "-e", "console.log(JSON.stringify(require('./src/utils/learnFiles').readLearnFiles().projects.find(({ slug }) => slug === 'orders-pipeline').workspace.solution))"));

const editor = (page: Page) => page.locator(".monaco-editor textarea, .monaco-editor .native-edit-context").first();
const output = (page: Page) => page.getByRole("region", { name: "Result" });
async function write(page: Page, text: string) {
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(text);
}

test("a project runs and is tested in the sandbox", async ({ page, browser }) => {
  test.setTimeout(150_000);
  await register(page);
  await page.goto("/projects?kind=sandbox");
  await page.getByRole("link", { name: /From Messy Orders/ }).click();
  await page.getByRole("link", { name: "Build it here", exact: true }).click();

  // What was just typed is saved first, so it is what runs
  await expect(editor(page)).toBeAttached();
  await write(page, 'import sys\nprint("Hello from the sandbox")\nsys.exit(3)');
  await button(page, "Run").click();
  await expect(output(page)).toContainText("Hello from the sandbox", { timeout: 30_000 });
  await expect(output(page)).toContainText("Ended with the code 3");

  await button(page, "Run tests").click();
  await expect(output(page)).toContainText("Read what they sent: 0 of 4 tests passed", { timeout: 60_000 });
  await expect(output(page)).toContainText("KeyError");

  // All of the solution, as if another device had saved it
  const call = page.waitForRequest((request) => request.url().includes("/projects/orders-pipeline") && !!request.headers().authorization);
  await page.reload();
  const { authorization } = (await call).headers();
  const url = "/api/v1/projects/orders-pipeline";
  const { version } = (await (await page.request.get(`${url}/workspace`, { headers: { authorization } })).json()).data;
  expect((await page.request.put(`${url}/workspace`, { headers: { authorization }, data: { files: solution(), version } })).ok()).toBe(true);
  // Nobody can say by themselves what is done
  expect((await page.request.put(`${url}/milestones/read/results`, { headers: { authorization }, data: { passed: [] } })).status()).toBe(400);
  await page.reload();
  await page.getByRole("tab", { name: "Tests" }).click();
  await button(page, "Test all milestones").click();
  await expect(page.getByText("All milestones are done.")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("link", { name: "Show it to others" }).click();
  await expect(page.getByText("4 of 4 done")).toBeVisible();

  // Others can read it
  await page.getByRole("link", { name: "Show it to others" }).click();
  await page.getByLabel("Title").fill(`My pipeline ${Date.now()}`);
  await page.locator("textarea").first().fill("All steps are in it.");
  await button(page, "Post").click();
  await expect(page).toHaveURL(/\/discuss\/[0-9a-f]{24}/);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(page.url());
  await button(guest, "Look at the files").click();
  await expect(guest.getByLabel("Files of", { exact: false })).toContainText("main.py");
  await expect(button(guest, "Run it")).toHaveCount(0);

  await guest.goto("/projects/orders-pipeline/workspace");
  await expect(guest.getByRole("link", { name: "Log in to run it" })).toBeVisible();
});
