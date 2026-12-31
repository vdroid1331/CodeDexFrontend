import { expect, test } from "@playwright/test";

import { button, editor, register, write } from "./helpers";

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
  // Not the field it was typed in, which is still there for a moment
  await expect(comment.getByRole("paragraph").filter({ hasText: /^A reply$/ })).toBeVisible();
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

  // Comments right below the problem
  await button(page, "Comments").click();
  await page.getByLabel("Write a comment").fill(`A hint of ${name}`);
  await button(page, "Comment").click();
  await expect(page.getByRole("article", { name: `Comment by ${name}` })).toContainText("A hint");
  await guest.goto("/problems/maximum-subarray");
  await guest.getByRole("button", { name: /^Discussion \(\d+\)$/ }).click();
  await expect(guest.getByRole("article", { name: `Comment by ${name}` })).toContainText("A hint");
  await guest.getByRole("tab", { name: "Solutions" }).click();
  await expect(guest.getByRole("group", { name: "Language of the solution" }).getByRole("button", { name: "Python" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("an interview, an offer without a name, and a solution next to the editor", async ({ page, browser }) => {
  const name = await register(page);
  const company = `Company ${name}`;
  const guest = await (await browser.newContext()).newPage();

  await page.goto("/discuss?topic=interview");
  await page.getByRole("link", { name: "New post" }).click();
  await expect(page.getByRole("textbox", { name: "Text" })).toHaveValue(/## Rounds/);
  await page.getByLabel("Company").fill(company);
  await page.getByLabel("Role").fill("SDE Intern");
  await page.getByLabel("Result").selectOption("offer");
  await page.getByLabel("Title", { exact: true }).fill("Two rounds");
  await page.getByLabel("Tags").fill("Graphs, dp");
  await button(page, "Post").click();
  await expect(page.getByRole("region", { name: "The job" })).toContainText("Got an offer");

  await page.goto("/discuss/new");
  await page.getByRole("button", { name: /^Compensation/ }).click();
  await page.getByLabel("Company").fill(company);
  await page.getByLabel("Role").fill("SDE 1");
  await page.getByLabel("Base salary a year").fill("2000000");
  await page.getByLabel("Stock a year").fill("400000");
  await expect(page.getByRole("status").filter({ hasText: "Together" })).toContainText("₹24L");
  await page.getByLabel("Title", { exact: true }).fill("My package");
  await page.getByLabel("Post without my name").check();
  await button(page, "Post").click();
  await expect(page.getByText("Anonymous (you)")).toBeVisible();
  await guest.goto(page.url());
  await expect(guest.getByRole("region", { name: "The job" })).toContainText("₹24L");
  await expect(guest.getByRole("main")).toContainText("Anonymous");
  await expect(guest.getByRole("link", { name, exact: true })).toHaveCount(0);

  // Both are found by their company
  await guest.goto(`/discuss?company=${encodeURIComponent(company.toLowerCase())}`);
  const posts = guest.getByRole("main").getByRole("listitem").filter({ has: guest.locator("time") });
  await expect(posts).toHaveCount(2);
  await guest.getByRole("group", { name: "What posts are about" }).getByRole("button", { name: "Compensation" }).click();
  await expect(guest).toHaveURL(/topic=compensation/);
  await expect(guest.getByRole("link", { name: /My package/ }).first()).toContainText("₹24L a year");

  // Changing it keeps the job
  await page.goto(`/discuss?company=${encodeURIComponent(company)}`);
  await page.getByRole("link", { name: /Two rounds/ }).click();
  await button(page, "Edit").click();
  await expect(page.getByLabel("Company")).toHaveValue(company);
  await page.getByLabel("Location").fill("Pune");
  await button(page, "Save").click();
  await expect(page.getByRole("region", { name: "The job" })).toContainText("Pune");

  await page.goto("/problems/customers-who-never-ordered");
  await editor(page).getByLabel("Language").selectOption({ label: "PostgreSQL" });
  await write(page, "SELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders) ORDER BY name;");
  await button(page, "Submit").click();
  await page.getByRole("link", { name: "View this submission" }).click();
  await page.getByRole("link", { name: /^Share/ }).click();
  await page.getByLabel("Title", { exact: true }).fill(`Short ${name}`);
  await page.getByLabel("Tags").fill(name);
  await button(page, "Post").click();
  await expect(page.getByRole("heading", { name: `Short ${name}` })).toBeVisible();
  await guest.goto("/problems/customers-who-never-ordered");
  await guest.getByRole("tab", { name: "Solutions" }).click();
  await guest.getByRole("button", { name: "PostgreSQL", exact: true }).click();
  await guest.getByLabel("Order").selectOption("new");
  await guest.getByRole("button", { name: new RegExp(`Short ${name}`) }).first().click();
  await expect(guest.getByText("NOT IN (SELECT customer_id")).toBeVisible();
  await expect(guest).toHaveURL(/\/customers-who-never-ordered$/);
  await guest.getByRole("button", { name: "Back to the list" }).click();
  await guest.getByRole("button", { name: "MySQL", exact: true }).click();
  await expect(guest.getByRole("button", { name: new RegExp(`Short ${name}`) })).toHaveCount(0);

  for (const target of [page, guest]) {
    await target.setViewportSize({ width: 375, height: 812 });
    for (const path of ["/", "/discuss", "/discuss?topic=compensation", "/problems", "/problems/customers-who-never-ordered"]) {
      await target.goto(path);
      await expect(target.getByRole("heading").first()).toBeVisible();
      await expect(target.getByRole("status").filter({ hasText: "Loading…" })).toHaveCount(0);
      expect(await target.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
    }
  }
});
