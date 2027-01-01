import { expect, test } from "@playwright/test";

import { button, register } from "./helpers";

test("a finished project can be shown, with links that say where they go", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const username = await register(page);

  await page.goto("/projects");
  await page.getByLabel("Track").selectOption("Data analysis");
  await page.getByLabel("Level").selectOption("easy");
  await page.getByRole("link", { name: /Why Do Users Leave\?/ }).click();
  const mine = page.getByRole("region", { name: "Your project" });
  await expect(mine).toContainText("Finish all milestones");

  const milestones = page.getByRole("region", { name: "Milestones" }).locator(".milestone");
  const count = await milestones.count();
  for (let i = 0; i < count; i++) {
    const milestone = milestones.nth(i);
    if ((await milestone.getAttribute("open")) === null) await milestone.locator("summary").first().click();
    const items = milestone.getByRole("checkbox");
    for (let j = 0; j < (await items.count()); j++) {
      await items.nth(j).click();
      await expect(items.nth(j)).toBeChecked();
      await expect(items.nth(j)).toBeEnabled();
    }
  }
  await expect(page.getByText(`${count} of ${count} done`)).toBeVisible();

  const code = page.getByLabel("Address of your code");
  await code.fill("http://example.com/shop");
  await button(page, "Save").click();
  await expect(mine.getByRole("alert")).toContainText("https://");
  await code.fill("https://example.com/me/users");
  await button(page, "Save").click();
  await mine.getByRole("link", { name: "Show it to others" }).click();
  await expect(page.getByRole("heading", { name: "Show your project" })).toBeVisible();
  await page.getByLabel("Title").fill("Why riders stop");
  await button(page, "Post").click();

  const facts = page.getByRole("region", { name: "The project" });
  const link = facts.getByRole("link", { name: "example.com/me/users" });
  await expect(link).toHaveAttribute("href", "https://example.com/me/users");
  await expect(link).toHaveAttribute("rel", /nofollow.*noopener/);
  await facts.getByRole("link", { name: "Why Do Users Leave?" }).click();
  await expect(page.getByRole("link", { name: "Your post about it" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Built by others" })).toContainText("Why riders stop");
  await page.goto(`/u/${username}`);
  await expect(page.getByRole("region", { name: "Projects" })).toContainText("Why riders stop");
  expect(errors).toEqual([]);
});

test("guests can read a project on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/projects/url-shortener");
  await expect(page.getByRole("heading", { name: "URL Shortener" })).toBeVisible();
  await expect(page.getByRole("checkbox").first()).toBeDisabled();
  await expect(page.getByRole("region", { name: "Your project" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
