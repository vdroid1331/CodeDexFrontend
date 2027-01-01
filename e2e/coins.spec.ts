import { expect, test } from "@playwright/test";

import { button, editor, inContainer, register, write } from "./helpers";

/** Any daily problem can come up, so the answer is from the sample problems. Their languages are named as in the editor. */
const SOLUTION = `
  const { LANGUAGE_INFO } = require('codedex-shared/contracts');
  const { solutions } = ['problems', 'tables', 'backend'].flatMap(name => require('./scripts/' + name)).find(({ problem }) => problem.title === process.argv[1]);
  const language = ['SQL', 'BASH', 'PYTHON'].find(name => solutions[name]) ?? Object.keys(solutions)[0];
  console.log(JSON.stringify([LANGUAGE_INFO[language].name, solutions[language]]))`;
const solutionOf = (title: string): string[] => JSON.parse(inContainer("problem", "node", "-e", SOLUTION, title));

test("coins for a visit and the daily problem, and a month of premium for them", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  const guest = await (await browser.newContext()).newPage();
  await guest.goto("/coins");
  await expect(guest.getByRole("region", { name: "Earn coins" }).getByRole("listitem")).toHaveCount(5);
  await expect(guest.getByRole("link", { name: "Log in to collect them" })).toBeVisible();

  const name = await register(page);
  await page.getByRole("banner").getByRole("link", { name: "1 coin", exact: true }).click();
  await expect(page.getByRole("region", { name: "History" }).getByRole("listitem")).toHaveText([/Daily visit.*\+1$/]);
  await expect(button(page, "Get premium")).toBeDisabled();
  await expect(page.getByText("1,999 more needed")).toBeVisible();

  await page.getByRole("link", { name: "Solve the daily problem" }).click();
  const [language, code] = solutionOf((await (await page.request.get("/api/v1/daily")).json()).data.problem.title);
  await editor(page).getByLabel("Language").selectOption({ label: language });
  await write(page, code);
  await button(page, "Submit").click();
  await expect(page.getByRole("heading", { name: "Accepted" })).toBeVisible();
  await page.goto("/coins");
  await expect(async () => {
    await page.reload();
    await expect(page.getByRole("status", { name: "Your balance" })).toHaveText("11", { timeout: 2000 });
  }).toPass();
  await expect(page.getByText("Done today")).toHaveCount(2);

  // As after many days
  inContainer("mongo", "mongosh", "--quiet", "codedex_auth", "--eval", `db.coinentries.insertOne({ userId: db.users.findOne({ username: "${name}" })._id, key: "test", amount: 2000, reason: { kind: "visits", date: "2026-01-01" }, at: new Date() })`);
  await page.reload();
  await button(page, "Get premium").click();
  await expect(page.getByText("You have a month more of premium.")).toBeVisible();
  await expect(page.getByRole("status", { name: "Your balance" })).toHaveText("11");
  await expect(page.getByRole("region", { name: "History" }).getByRole("listitem").first()).toContainText("One month of premium");
  await page.goto("/premium");
  await expect(page.getByText(/You have premium until/)).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/coins", "/"]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
  expect(errors).toEqual([]);
});
