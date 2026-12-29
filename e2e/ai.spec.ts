import { expect, test } from "@playwright/test";

import { button, makeAdmin, register, write } from "./helpers";

const WRONG = "class Solution: maxSubArray = lambda self, nums: max(nums)";
const RIGHT = `from itertools import accumulate
class Solution: maxSubArray = lambda self, nums: max(accumulate(nums, lambda best, num: max(num, best + num)))`;

test("hints, an explanation and a review", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  const username = await register(page);
  await page.goto("/problems/maximum-subarray");
  await page.getByRole("tab", { name: "Hints" }).click();
  await expect(page.getByText(/AI requests left today|not available right now/)).toBeVisible();
  // Never use up the free limit of a real model
  test.skip(!(await page.getByText("Test mode").isVisible()), "needs AI_MOCK=true");

  await expect(page.getByText("5 of 5 AI requests left today")).toBeVisible();
  await page.getByLabel("Language").selectOption("PYTHON");
  // New each time, because a question that was asked before costs nothing
  await write(page, `# ${username}`);
  await button(page, "Get hints").click();
  await expect(page.getByRole("heading", { name: "A nudge" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The approach" })).toBeHidden();
  await button(page, "Show the approach").click();
  await button(page, "Show the key step").click();
  await expect(page.getByRole("heading", { name: "The key step" })).toBeVisible();
  await expect(page.getByText("4 of 5 AI requests left today")).toBeVisible();
  // They are still there after looking at something else
  await page.getByRole("tab", { name: "Description" }).click();
  await page.getByRole("tab", { name: "Hints" }).click();
  await expect(page.getByRole("heading", { name: "The key step" })).toBeVisible();

  await write(page, WRONG);
  await button(page, "Submit").click();
  await button(page, "Explain my failure").click();
  const feedback = page.getByRole("region", { name: "AI feedback" });
  await expect(feedback.getByRole("heading", { name: "Why it failed" })).toBeVisible();
  await expect(feedback).toContainText("Why, in line 1");
  await expect(feedback).toContainText("The verdict comes from the tests alone");

  await page.getByRole("link", { name: "View this submission" }).click();
  await expect(feedback.getByRole("heading", { name: "Why it failed" })).toBeVisible();

  await button(page, "Edit and submit again").click();
  await write(page, RIGHT);
  await button(page, "Submit").click();
  await button(page, "Review my code").click();
  await expect(feedback.getByRole("heading", { name: "Code review" })).toBeVisible();
  await expect(feedback).toContainText("O(n)");

  // In an interview, there is no help
  await page.goto("/interviews");
  await button(page, "Start the interview").click();
  await page.locator("a[href*='/problems/']").first().click();
  await expect(page.getByRole("navigation", { name: "Interview" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Submissions" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Hints" })).toHaveCount(0);

  await makeAdmin(page, username);
  await page.goto("/admin/ai");
  await expect(page.getByRole("row", { name: /test-model/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Explanations/ })).toBeVisible();
  expect(errors).toEqual([]);
});
