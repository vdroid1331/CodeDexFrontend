import { expect, type Page, test } from "@playwright/test";

import { button, register } from "./helpers";

const SLUG = "design-a-url-shortener";

const step = (page: Page, name: string) => page.getByRole("list", { name: "Steps" }).getByRole("button", { name });

/** A rectangle with a word in it. */
async function draw(page: Page, word: string) {
  const board = page.getByRole("group", { name: "Drawing board" });
  await board.scrollIntoViewIfNeeded();
  await expect(board.locator("canvas").first()).toBeVisible();
  const { x, y, width, height } = (await board.boundingBox())!;
  const [left, top] = [x + width / 2 - 80, y + height / 2 - 50];
  await page.mouse.click(left, top);
  await page.keyboard.press("r");
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + 160, top + 90, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.press("Enter");
  await page.keyboard.type(word);
  await page.keyboard.press("Escape");
}

test("a system is designed step by step, with a drawing and estimates that are checked", async ({ page, baseURL }) => {
  const errors: string[] = [];
  const elsewhere: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(baseURL!).origin) elsewhere.push(request.url());
  });
  await register(page);
  await page.goto(`/problems/${SLUG}`);
  await expect(button(page, "Send the answer")).toBeDisabled();
  await page.getByLabel("Requirements").fill("Short links that are opened often");
  await button(page, "Next: Estimates").click();
  await page.getByLabel("Estimate 1").fill("1,157");
  await page.getByLabel("Estimate 2").fill("5000");
  await step(page, "Drawing").click();
  await draw(page, "Cache");
  await expect(step(page, "Drawing")).toHaveAccessibleName(/has an answer/);

  // Nothing is lost
  await page.reload();
  await expect(step(page, "Requirements")).toHaveAccessibleName(/has an answer/);
  await expect(page.getByLabel("Requirements")).toHaveValue("Short links that are opened often");
  await button(page, "Send the answer").click();

  await expect(page.getByText("Close enough.")).toBeVisible();
  await expect(page.getByText("Not close.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Your Drawing" }).locator("canvas").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deep dives" })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Diagram/ }).locator("svg")).toBeVisible();
  await page.getByRole("checkbox").first().check();

  await page.goto("/lists");
  await page.goto(`/problems/${SLUG}#answers`);
  await expect(page.getByRole("tab", { selected: true })).toHaveText(/answers/i);
  expect(errors).toEqual([]);
  expect(elsewhere).toEqual([]);
});

test("a system design interview ends with the answer", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await register(page);
  await page.goto("/interviews");
  await page.getByLabel("Kind").selectOption("design");
  await expect(page.getByLabel("Problems")).toHaveCount(0);
  await button(page, "Start the interview").click();
  await page.locator("a[href*='/problems/']").first().click();
  await expect(page.getByRole("navigation", { name: "Interview" }).getByRole("timer")).toHaveText(/^4[45]:\d\d$/);
  await page.getByLabel("Requirements").fill("It answers quickly");

  const hasMock = await page.getByText("Test mode").isVisible();
  if (hasMock) {
    await page.getByLabel("Your message").fill("How many users are there?");
    await page.getByLabel("Your message").press("Enter");
    const conversation = page.getByRole("list", { name: "Conversation" });
    await expect(conversation.getByRole("listitem")).toHaveCount(3);
    await button(page, "Ask me about my design").click();
    await expect(conversation.getByRole("listitem")).toHaveCount(5);
  }

  await button(page, "Send the answer").click();
  await expect(page.getByRole("heading", { name: "Trade-offs" })).toBeVisible();
  await page.getByRole("link", { name: "Practice interview" }).click();
  await expect(page.getByText("Your answer was sent")).toBeVisible();
  await expect(button(page, "End it now")).toHaveCount(0);
  if (hasMock) {
    await button(page, "Get feedback").click();
    await expect(page.getByText("Going into detail")).toBeVisible();
  }
  await page.getByRole("link", { name: "All interviews" }).click();
  await expect(page.getByRole("link", { name: /System design interview.*Answer sent/ })).toBeVisible();
  expect(errors).toEqual([]);
});
