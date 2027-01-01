import { expect, test } from "@playwright/test";

import { button, register } from "./helpers";

test("an article with its quiz counts for a roadmap, and so does a step that is known already", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await register(page);

  await page.goto("/learn");
  await page.getByRole("searchbox", { name: "Search articles" }).fill("how fast");
  await page.keyboard.press("Enter");
  await page.getByRole("region", { name: "Articles" }).getByRole("link", { name: /How Fast Is It/ }).click();
  const quiz = page.getByRole("region", { name: "Quiz" });
  await quiz.getByLabel(/as there are about/).check();
  await button(page, "Check the answer").click();
  await expect(quiz.getByRole("status")).toContainText("Right!");
  await button(page, "Next question").click();
  await expect(quiz.getByRole("button", { name: /^Question 2/ })).toHaveAttribute("aria-pressed", "true");
  await button(page, "Mark as read").click();
  await expect(button(page, "Mark as not read")).toBeVisible();

  // The article and its question are two things of the first step
  await page.getByRole("link", { name: "DSA From Zero" }).click();
  const step = page.getByRole("button", { name: /How fast is it\?/ });
  await expect(step).toContainText("2 of 4 done");
  await button(page, "Start").click();
  await expect(page).toHaveURL(/#speed$/);
  await button(page, "I know this already").click();
  await expect(step).toContainText("Done");
  await expect(page.getByText(/1 of \d+ steps done/)).toBeVisible();
  await page.goto("/learn");
  await expect(page.getByRole("region", { name: "Roadmaps" }).getByRole("link", { name: /DSA From Zero/ })).toContainText(/1 of \d+ steps done/);
  expect(errors).toEqual([]);
});

test("guests can read a roadmap on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/roadmaps/one-week-before");
  await page.getByRole("button", { name: /^Your stories/ }).click();
  const step = page.getByRole("region", { name: "Your stories" });
  await expect(step.getByRole("link", { name: /Stories/ }).first()).toBeVisible();
  await expect(button(page, "I know this already")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
