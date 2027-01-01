import { expect, type Page, test } from "@playwright/test";

import { button, editor, inContainer, makeAdmin, register, write } from "./helpers";

type PageFiles = { html?: string; css?: string; js?: string };
type Source = { title: string; question: { solution: PageFiles }; traps: { files: PageFiles }[] };

const sources: Source[] = JSON.parse(inContainer("problem", "node", "-e", "console.log(JSON.stringify(require('./scripts/frontend').sources))"));
const sourceOf = (title: string) => sources.find((source) => source.title === title)!;

const openFile = (page: Page, name: string) => editor(page).getByRole("tab", { name }).click();
const preview = (page: Page) => page.frameLocator('iframe[title="Your page"]');
const tests = (page: Page) => page.getByRole("region", { name: "Result" }).getByRole("listitem");

test("a page is written, tested in the browser and sent", async ({ page }) => {
  const errors: string[] = [];
  // What is wrong in the page of the user isn't a mistake of ours
  page.on("pageerror", (error) => error.stack?.includes("your-code.js") || errors.push(error.message));
  await register(page);
  const { question, traps } = sourceOf("A Counter With Limits");

  const loaded = page.waitForResponse(/problems\/a-counter-with-limits$/);
  await page.goto("/problems/a-counter-with-limits");
  expect(await (await loaded).text()).not.toContain(JSON.stringify(question.solution.js).slice(1, -1));
  await expect(page.getByRole("heading", { name: "17751. A Counter With Limits" })).toBeVisible();

  // What is written is there at once, and can't reach CodeDex
  await openFile(page, "JavaScript");
  await write(page, 'let text = "nothing"; try { text = parent.document.title; } catch { text = "locked in"; } document.body.textContent = text; console.log("Hello", [1, 2]);');
  await expect(preview(page).locator("body")).toHaveText("locked in");
  await expect(page.getByRole("region", { name: "Console" })).toContainText("Hello");
  await write(page, "const a = 1;\nconst b = a.b.c;");
  await expect(page.getByRole("region", { name: "Console" })).toContainText("line 2 of your JavaScript");

  // A mistake is found, by name
  await write(page, traps[0].files.js!);
  await button(page, "Run tests").click();
  await expect(page.getByText("2 of 3 tests passed")).toBeVisible();
  await expect(tests(page).filter({ hasText: "Failed:" })).toHaveCount(1);
  await page.reload();
  await expect(editor(page)).toContainText("Saved in this browser");
  await button(page, "Submit").click();
  await expect(page.getByText("Sent, but not all tests passed.")).toBeVisible();

  await openFile(page, "JavaScript");
  await write(page, question.solution.js!);
  await button(page, "Submit").click();
  await expect(page.getByText("Solved!")).toBeVisible();
  await page.getByRole("tab", { name: "Your answers" }).click();
  await expect(page.getByRole("tabpanel").getByRole("listitem").filter({ hasText: /^(Right|Not right)/ })).toHaveText([/^Right/, /^Not right/]);

  // Who has solved it sees the solution
  await page.getByRole("tab", { name: "Solution" }).click();
  await expect(page.getByRole("region", { name: "JavaScript", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("React, and a loop without an end", async ({ page }) => {
  await register(page);
  await page.goto("/problems/stars-for-a-review");
  await expect(preview(page).getByText("3 stars")).toBeVisible();
  await write(page, sourceOf("Stars for a Review").question.solution.js!);
  await expect(preview(page).getByRole("button", { name: "5 stars" })).toBeVisible();
  await button(page, "Run tests").click();
  await expect(page.getByText("4 of 4 tests passed")).toBeVisible();

  // Who hasn't can ask for it, and then it doesn't count on that day
  await write(page, "export default () => <p>Nothing</p>;");
  await button(page, "Submit").click();
  await expect(page.getByText("Sent, but not all tests passed.")).toBeVisible();
  await page.getByRole("tab", { name: "Solution" }).click();
  await button(page, "Show the solution").click();
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Put it into the editor").click();
  await button(page, "Submit").click();
  await expect(page.getByText("it counts if you solve it again on another day")).toBeVisible();

  await page.getByRole("tab", { name: "Your page" }).click();
  await write(page, "while (true);");
  await expect(page.getByText("Your page doesn't answer.")).toBeVisible({ timeout: 15_000 });
  await write(page, "export default () => <p>Here again</p>;");
  await button(page, "Draw it again").click();
  await expect(preview(page).getByText("Here again")).toBeVisible({ timeout: 15_000 });
});

test("an admin writes a problem about a page", async ({ page }) => {
  await makeAdmin(page, await register(page));
  await page.goto("/admin/problems");
  await button(page, "New problem").click();
  const title = `A page ${Date.now()}`;
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByRole("combobox").selectOption("page");
  await button(page, "Create the draft").click();
  await page.getByRole("tab", { name: "Answer" }).click();
  await page.getByLabel("Name of test 1").fill("Says hello");
  const write = async (name: string, code: string) => {
    await page.getByRole("group", { name, exact: true }).locator(".view-lines").click();
    await page.keyboard.insertText(code);
  };
  await write("Code of test 1", 'ok(sees("Hello"), "It should say Hello");');
  await write("HTML of the solution", "<h1>Hello</h1>");
  await button(page, "Test the solution").click();
  await expect(page.getByText("The solution: 1 of 1 passed")).toBeVisible();
  await button(page, "Test the start").click();
  await expect(page.getByText("The start: 0 of 1 passed")).toBeVisible();
});
