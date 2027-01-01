import { readFileSync } from "node:fs";

import { expect, type Page, test } from "@playwright/test";

import { button, inContainer, register } from "./helpers";

type Files = Record<string, string>;
/** The solution isn't in any answer of the API, so it comes from the files of the service. */
const solution = (): Files =>
  JSON.parse(inContainer("problem", "node", "-e", "console.log(JSON.stringify(require('./src/utils/learnFiles').readLearnFiles().projects.find(({ slug }) => slug === 'focus-timer').workspace.solution))"));

const editor = (page: Page) => page.locator(".monaco-editor textarea, .monaco-editor .native-edit-context").first();
const saved = (page: Page, text: string) => expect(page.locator(".ws-footer [data-state]")).toHaveText(text, { timeout: 15_000 });

/** As if another device had saved it. */
async function saveFiles(page: Page, files: Files) {
  const call = page.waitForRequest((request) => request.url().includes("/projects/focus-timer") && !!request.headers().authorization);
  await page.reload();
  const { authorization } = (await call).headers();
  const url = "/api/v1/projects/focus-timer/workspace";
  const { version } = (await (await page.request.get(url, { headers: { authorization } })).json()).data;
  expect((await page.request.put(url, { headers: { authorization }, data: { files, version } })).ok()).toBe(true);
}

test("a project is built, tested and shown in the browser", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await register(page);
  await page.goto("/projects?kind=browser");
  await page.getByRole("link", { name: /Focus Timer/ }).click();
  await page.getByRole("link", { name: "Build it here" }).click();

  // A file of its own, which the page imports
  await saved(page, "As it was at the start");
  await button(page, "New file").click();
  await page.getByLabel("Name, with its folders").fill("../out.js");
  await button(page, "Create").click();
  await expect(page.getByRole("dialog").getByRole("alert")).not.toBeEmpty();
  await page.getByLabel("Name, with its folders").fill("src/hello.js");
  await button(page, "Create").click();
  await expect(page.getByRole("button", { name: "hello.js" })).toHaveAttribute("aria-current", "true");
  await editor(page).focus();
  await page.keyboard.insertText('export const text = "Hello from a module";');
  await button(page, "main.js").click();
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText('import { text } from "./hello.js";\ndocument.querySelector("h1").textContent = text;');
  await expect(page.frameLocator("iframe").getByRole("heading")).toHaveText("Hello from a module");
  await saved(page, "Saved");
  await page.reload();
  await expect(page.frameLocator("iframe").getByRole("heading")).toHaveText("Hello from a module");

  // A mistake is shown with its file
  await button(page, "hello.js").click();
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("\n\nnothing();");
  await expect(page.getByRole("region", { name: "Console" })).toContainText("line 3 of src/hello.js");

  // Newer files from somewhere else aren't replaced without a question
  await saved(page, "Saved");
  const other = await page.context().newPage();
  await other.goto("/projects/focus-timer/workspace");
  // Together more than the gateway takes anywhere else
  const large = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`docs/${i}.txt`, "x".repeat(190_000)]));
  await saveFiles(other, { ...solution(), ...large });
  await other.close();
  await editor(page).focus();
  await page.keyboard.insertText("// mine");
  await button(page, "The newer ones").click({ timeout: 15_000 });
  await expect(button(page, "settings.js")).toBeVisible();

  await button(page, "Run tests").click();
  await expect(page.getByRole("status").filter({ hasText: "3 of 3 tests passed" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /^Next:/ }).click();
  await button(page, "Test all milestones").click();
  await expect(page.getByText("All milestones are done.")).toBeVisible({ timeout: 90_000 });

  const download = page.waitForEvent("download");
  await button(page, "Download").click();
  const zip = readFileSync(await (await download).path());
  expect(zip.subarray(0, 4).toString("latin1")).toBe("PK\x03\x04");
  expect(zip.includes("focus-timer/package.json")).toBe(true);

  await page.getByRole("link", { name: "Show it to others" }).click();
  await page.getByRole("link", { name: "Show it to others" }).click();
  await page.getByLabel("Title").fill("My quiet timer");
  await button(page, "Post").click();
  await expect(button(page, "Look at the files")).toBeVisible();

  const guest = await browser.newPage();
  await guest.goto(page.url());
  await expect(guest.locator("iframe")).toHaveCount(0);
  await button(guest, "Look at the files").click();
  await button(guest, "settings.js").click();
  await expect(guest.locator("pre[aria-label='src/settings.js']")).toContainText("localStorage");
  await expect(guest.locator("iframe")).toHaveCount(0);
  await button(guest, "Run it").click();
  await expect(guest.frameLocator("iframe").getByRole("timer")).toHaveText("25:00");
  await guest.close();
  expect(errors).toEqual([]);
});

test("a page that somebody made can't leave its frame", async ({ page }) => {
  // What really leaves the browser. Refused requests don't get this far
  const outside: string[] = [];
  await page.context().route("https://example.com/**", (route) => {
    outside.push(route.request().url());
    return route.fulfill({ body: "outside" });
  });
  await page.goto("/projects/focus-timer/workspace");
  await button(page, "main.js").click();
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(`
console.log("Started");
try { top.location = "https://example.com/top"; } catch { }
try { parent.document.title = "Changed"; } catch { }
fetch("https://example.com/fetch").catch(() => { });
new Image().src = "https://example.com/image";
open("https://example.com/open");
const form = Object.assign(document.createElement("form"), { action: "https://example.com/form" });
document.body.append(form);
form.submit();
setTimeout(() => { location = "https://example.com/frame"; }, 300);`);
  await expect(page.getByRole("region", { name: "Console" })).toContainText("Started");
  await page.waitForTimeout(1500);
  expect(outside).toEqual([]);
  await expect(page).toHaveURL(/focus-timer\/workspace/);
  await expect(page).not.toHaveTitle("Changed");
});

test("guests keep their files on a phone, and take them along", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/projects/expenses/workspace");
  await expect(page.frameLocator("iframe").getByRole("heading")).toHaveText("Where does the money go?");
  await button(page, "New file").click();
  await page.getByLabel("Name, with its folders").fill("notes.txt");
  await button(page, "Create").click();
  await saved(page, "Saved in this browser");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await register(page);
  await page.goto("/projects/expenses/workspace");
  await expect(button(page, "notes.txt")).toBeVisible();
  await saved(page, "Saved");
  expect(await page.evaluate(() => localStorage.getItem("codedex.workspace.expenses"))).toBeNull();
  await page.goto("/projects/expenses/workspace");
  await expect(button(page, "notes.txt")).toBeVisible();
});
