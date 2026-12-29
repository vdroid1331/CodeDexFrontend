import { expect, test } from "@playwright/test";

import { button, register } from "./helpers";

test("a post with comments and replies, which guests can read", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const name = await register(page);
  const title = `How to begin ${name}`;

  await page.getByRole("link", { name: "Discuss" }).click();
  await page.getByRole("link", { name: "New post" }).click();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByRole("textbox", { name: "Text" }).fill("Start with **easy** ones. <b id='raw'>x</b> [bad](javascript:alert(1)) ![spy](https://example.com/spy.png)");
  await button(page, "Preview").click();
  await expect(page.getByRole("region", { name: "Preview" }).locator("strong")).toHaveText("easy");
  await button(page, "Post").click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  // Nothing of what users write runs, or is loaded from elsewhere
  await expect(page.locator("#raw, .ws-statement img, a[href^='javascript']")).toHaveCount(0);
  await expect(button(page, "Vote up")).toBeDisabled();

  await page.getByLabel("Write a comment").fill("I agree with myself");
  await button(page, "Comment").click();
  const comment = page.getByRole("article", { name: `Comment by ${name}` });
  await expect(comment).toContainText("I agree with myself");
  await button(page, "Reply").click();
  await page.getByLabel(`Reply to ${name}`).fill("A reply");
  await page.getByLabel(`Reply to ${name}`).locator("xpath=../..").getByRole("button", { name: "Reply", exact: true }).click();
  await expect(comment.getByText("A reply", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "2 comments" })).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(page.url());
  await button(guest, "Show 1 reply").click();
  await expect(guest.getByText("A reply", { exact: true })).toBeVisible();
  await button(guest, "Vote up").first().click();
  await expect(guest.getByRole("heading", { name: "Log in" })).toBeVisible();

  // What was answered stays for its replies
  await button(page, "Delete").nth(1).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("This comment was deleted.")).toBeVisible();

  await button(page, "Edit").first().click();
  await page.getByLabel("Title", { exact: true }).fill(`${title}, again`);
  await button(page, "Save").click();
  await expect(page.getByRole("heading", { name: `${title}, again` })).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of [new URL(page.url()).pathname, "/discuss", "/discuss/new", "/discuss/new?problem=maximum-subarray&kind=solution"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Loading…" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
  // Not solved yet
  await page.getByLabel("Title", { exact: true }).fill("Mine");
  await page.getByRole("textbox", { name: "Text" }).fill("Look");
  await button(page, "Post").click();
  await expect(page.getByRole("alert").filter({ hasText: "Solve this problem first" })).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/problems/maximum-subarray");
  await page.getByRole("tab", { name: "Discuss" }).click();
  await button(page, "Questions").click();
  await expect(page.getByRole("link", { name: "Ask a question" })).toBeVisible();
  expect(errors).toEqual([]);
});
