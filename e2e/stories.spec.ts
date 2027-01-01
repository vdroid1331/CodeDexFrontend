import { expect, test } from "@playwright/test";

import { button, register } from "./helpers";

const QUESTION = "a-conflict-with-a-colleague";

test("a story is written once, and answers a question", async ({ page }) => {
  const errors: string[] = [];
  const sent: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/ai/feedback")) sent.push(request.postData() ?? "");
  });
  await register(page);
  await page.goto(`/problems/${QUESTION}`);
  await expect(page.getByText("No story of yours is linked to this question.")).toBeVisible();
  await page.getByRole("link", { name: "Write a story" }).click();

  // The question it was opened from is linked already
  const questions = page.getByRole("region", { name: "Questions it answers" });
  await expect(questions.getByRole("link", { name: /A Conflict With a Colleague/ })).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByLabel("Title").fill("Two people, one table");
  await page.getByLabel("Situation").fill("We built an app for our canteen.");
  await page.getByLabel("Action").fill("I asked what was behind it.");
  await button(page, "Add questions").click();
  await page.getByLabel("Search questions").fill("trust");
  await button(page, "Add When You Had to Win Trust").click();
  await button(page, "Save").click();
  await expect(page).toHaveURL(/\/stories\/[0-9a-f]{24}$/);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  const feedback = page.getByRole("region", { name: "AI feedback" });
  const hasMock = await feedback.getByText("Test mode").isVisible();
  if (hasMock) {
    expect(sent).toEqual([]);
    await page.getByLabel("Result", { exact: true }).fill("It was done in a day.");
    await expect(button(page, "Ask for feedback")).toBeDisabled();
    await button(page, "Save").click();
    await button(page, "Ask for feedback").click();
    await expect(feedback.getByText("What to improve")).toBeVisible();
    await expect(button(page, "Ask again")).toBeVisible();
  }

  await page.getByRole("link", { name: "All stories" }).click();
  await expect(page.getByRole("status").getByText("1 story")).toBeVisible();
  await expect(page.getByRole("link", { name: /Two people, one table.*2 questions/ })).toBeVisible();

  await page.goto(`/problems/${QUESTION}`);
  await button(page, "Use Two people, one table").click();
  await expect(page.getByLabel("Your answer")).toHaveValue(/^Situation: We built an app for our canteen\.\n\nAction: I asked/);
  await button(page, "Send the answer").click();
  await expect(page.getByRole("heading", { name: "Typical mistakes" })).toBeVisible();
  if (hasMock) {
    await button(page, "Ask for feedback").click();
    await expect(page.getByRole("region", { name: "AI feedback" }).getByText("What they may ask next")).toBeVisible();
  }

  await page.goto("/stories");
  await page.getByRole("link", { name: /Two people, one table/ }).click();
  await button(page, "Delete this story").click();
  await button(page, "Delete").click();
  await expect(page.getByText("You haven't written one yet.")).toBeVisible();
  expect(errors).toEqual([]);
});
