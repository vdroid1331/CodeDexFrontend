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

  // In an interview, there is no help, but somebody who asks
  await page.goto("/interviews");
  await button(page, "Start the interview").click();
  await page.locator("a[href*='/problems/']").first().click();
  await expect(page.getByRole("navigation", { name: "Interview" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Submissions" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Hints" })).toHaveCount(0);
  await expect(page.getByText("Similar problems")).toHaveCount(0);
  await page.getByRole("tab", { name: "Interviewer" }).click();
  const conversation = page.getByRole("list", { name: "Conversation" });
  await expect(conversation.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText("The whole interview counts as one request.")).toBeVisible();
  await page.getByLabel("Your message").fill("Can the list be empty?");
  // What isn't sent yet stays
  await page.getByRole("tab", { name: "Description" }).click();
  await page.getByRole("tab", { name: "Interviewer" }).click();
  await page.getByLabel("Your message").press("Enter");
  await expect(conversation.getByRole("listitem")).toHaveText([/^Interviewer/, "YouCan the list be empty?", /This is a test answer/]);
  await expect(page.getByLabel("Your message")).toHaveValue("");
  await button(page, "Ask me about my code").click();
  await expect(conversation.getByRole("listitem")).toHaveCount(5);
  await expect(page.getByText("10 messages left")).toBeVisible();

  await page.getByRole("link", { name: "Practice interview" }).click();
  await button(page, "End it now").click();
  const result = page.getByRole("region", { name: "Interviewer's feedback" });
  await button(page, "Get feedback").click();
  await expect(result.getByText("4 of 5")).toBeVisible();
  await expect(result.getByText("No score", { exact: true })).toBeVisible();
  await result.getByText(/^What you said about/).click();
  await expect(result.getByText("Can the list be empty?")).toBeVisible();

  await makeAdmin(page, username);
  await page.goto("/admin/ai");
  await expect(page.getByRole("row", { name: /test-model/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Explanations/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a draft becomes a problem, and more tests are suggested", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await makeAdmin(page, await register(page));
  await page.goto("/admin/problems");
  await button(page, "Draft with AI").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/^(Test mode|This text goes)/)).toBeVisible();
  test.skip(!(await dialog.getByText("Test mode").isVisible()), "needs AI_MOCK=true");
  await dialog.getByLabel("What is it about?").fill("Neighbors in a list");
  await button(page, "Write a draft").click();
  await expect(dialog.getByRole("heading", { name: /Largest Step/ })).toBeVisible();
  await dialog.getByText("3 tests").click();
  await expect(dialog.getByLabel("Sample: A small example")).toBeChecked();
  await button(page, "Use this draft").click();

  await expect(page.getByRole("heading", { name: "Test Draft: Largest Step", level: 1 })).toBeVisible();
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Tests" }).click();
  await expect(page.getByText("3 of 3 tests were added.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("row", { name: /1 4 2/ }).getByRole("cell").nth(2)).toHaveText("3");

  await button(page, "Suggest tests").click();
  await dialog.getByRole("button", { name: "Suggest tests" }).click();
  await expect(dialog.getByLabel("Code for: Made up, but it works")).toHaveValue("test([7])");
  await dialog.getByLabel("Code for: Made up, but it works").fill("test([-1000, 1000])");
  await button(page, "Make 2 tests").click();
  await expect(page.getByText("1 of 2 tests were added.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("status").filter({ hasText: "ValueError: made up" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "2000", exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Checks and publishing" }).click();
  await expect(page.getByRole("button", { name: /^Publish version/ })).toBeDisabled();
  await button(page, "Check the solutions").click();
  await expect(page.getByText("4 of 4 tests")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /^Publish version/ })).toBeEnabled();
  expect(errors).toEqual([]);
});
