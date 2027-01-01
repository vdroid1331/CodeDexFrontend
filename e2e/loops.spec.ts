import { expect, test } from "@playwright/test";

import { button, inContainer, register } from "./helpers";

test("a loop with a test, a talk and a report", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  const main = page.getByRole("main");
  const loops = page.getByRole("list", { name: "Loops" }).getByRole("listitem");
  const round = (title: string) => page.getByRole("list", { name: "Rounds" }).getByRole("listitem").filter({ has: page.getByRole("heading", { name: title }) });

  // Everyone can read them, and for companies it says where they come from
  await page.goto("/loops");
  await expect(loops).toHaveCount(12);
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.getByLabel("Company").selectOption("Amazon");
  await expect(loops).toHaveCount(2);
  await page.getByRole("link", { name: /^Amazon SDE 1/ }).click();
  await expect(page.getByLabel("Where this comes from")).toContainText("As reported by candidates, not by Amazon");
  await expect(page.getByRole("link", { name: "Log in to start" })).toBeVisible();

  await register(page);
  await page.goto("/loops/amazon-sde-1");
  await expect(main).toContainText("Loops of a company are part of premium");
  await page.goto("/loops?role=SDE+Intern&company=none");
  await page.getByRole("link", { name: /^SDE Intern/ }).click();
  await button(page, "Start this loop").click();

  // Questions and code share the clock, and both have to be over
  const first = round("1. Online assessment");
  await first.getByRole("button", { name: "Start this round" }).click();
  await expect(first).toContainText("Both parts have the same clock");
  await expect(page.getByText("Start this round")).toHaveCount(0);
  await first.getByRole("link", { name: "Go to the questions" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SDE Intern: Online assessment");
  await expect(page.getByRole("navigation", { name: "Questions" }).getByRole("button")).toHaveCount(18);
  await button(page, "End the test").click();
  await expect(page.getByRole("region", { name: "Result" })).toContainText("18 without an answer");
  await page.getByRole("link", { name: "Back to the loop" }).click();
  await expect(first).toContainText("0 of 18 right");
  await first.getByRole("link", { name: "Go to the interview" }).click();
  await button(page, "End it now").click();
  await expect(page.getByRole("region", { name: "Result" })).toContainText("0 of 2 problems solved");
  await page.getByRole("link", { name: "Back to the loop" }).click();
  await expect(first).toContainText("0 of 100");

  for (const title of ["2. Coding", "3. CS basics"]) await round(title).getByRole("button", { name: "Skip it" }).click();
  await round("4. HR and behavior").getByRole("button", { name: "Start this round" }).click();
  await round("4. HR and behavior").getByRole("link", { name: "Go to the interview" }).click();
  await main.getByRole("listitem").getByRole("link").first().click();
  for (let i = 1; i <= 4; i++) {
    await page.getByRole("textbox", { name: /answer/i }).first().fill(`Answer ${i}: I asked my team, and we measured it.`);
    await button(page, "Send the answer").click();
    await expect(page.getByRole("region", { name: "Model answer" })).toBeVisible();
    await page.getByRole("link", { name: i < 4 ? "Next question" : "Back to the interview" }).click();
  }
  await expect(main.getByText("Your answer was sent")).toHaveCount(4);
  await page.getByRole("link", { name: "Back to the loop" }).click();
  const report = page.getByRole("region", { name: "Report" });
  await expect(report).toContainText("Work on Online assessment first");
  await expect(report).toContainText("2 rounds were skipped");
  await expect(report.getByRole("link", { name: "CS Basics for Interviews" })).toBeVisible();

  await page.getByRole("link", { name: "All loops" }).click();
  await expect(page.getByRole("region", { name: "Your loops" }).getByRole("listitem")).toHaveCount(1);
  await page.goto("/loops/sde-1");
  await expect(main).toContainText("You have had your free loop");
  await expect(button(page, "Start this loop")).toBeDisabled();
  await page.goto("/interviews");
  await expect(page.getByText("3 free interviews left")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a page is built in an interview", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());
  await register(page);
  await page.goto("/interviews");
  await page.getByLabel("Kind").selectOption("page");
  await page.getByLabel("Problems").selectOption("1");
  await page.getByLabel("Difficulty").selectOption("easy");
  await button(page, "Start the interview").click();
  await page.getByRole("main").getByRole("listitem").getByRole("link").first().click();
  await expect(page.getByRole("navigation", { name: "Interview" }).getByRole("timer")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Solution" })).toHaveCount(0);
  const title = (await page.getByRole("heading", { level: 1 }).innerText()).replace(/^\d+\. /, "");
  await button(page, "Submit").click();
  await expect(page.getByText("Sent, but not all tests passed.")).toBeVisible({ timeout: 60_000 });

  // Where the files of an interview are kept, apart from those of the problem
  const solution = JSON.parse(inContainer("problem", "node", "-e", "console.log(JSON.stringify(require('./scripts/frontend').sources.find(({ title }) => title === process.argv[1]).question.solution))", title));
  const [, id, problemId] = page.url().match(/interviews\/(\w+)\/problems\/(\w+)/)!;
  await page.evaluate(([key, files]) => localStorage.setItem(key, files), [`codedex.page.${id}.${problemId}`, JSON.stringify(solution)]);
  await page.reload();
  await button(page, "Submit").click();
  await expect(page.getByText("Solved!")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("link", { name: "See how it went" }).click();
  await expect(page.getByRole("region", { name: "Result" })).toContainText("1 of 1 problem solved");
  await expect(page.getByRole("main")).toContainText(/Solved after \d/);
});
