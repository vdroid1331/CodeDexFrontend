import { expect, test } from "@playwright/test";

import { button, editor, inContainer, register, write } from "./helpers";

/** Interviews choose a problem at random, so the answer comes from the sample problems. */
const solutionOf = (title: string): string =>
  inContainer("problem", "node", "-e", "console.log([...require('./scripts/problems'), ...require('./scripts/tables')].find(({ problem }) => problem.title === process.argv[1]).solutions.SQL)", title);

test("an SQL interview, then premium with a test payment, and companies", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  const name = await register(page);

  await page.goto("/interviews");
  await expect(page.getByText("3 free interviews left")).toBeVisible();
  await page.getByLabel("Kind").selectOption("sql");
  await page.getByLabel("Problems").selectOption("1");
  await page.getByLabel("Difficulty").selectOption("easy");
  await button(page, "Start the interview").click();
  await page.getByRole("main").getByRole("listitem").getByRole("link").first().click();

  await expect(page.getByRole("navigation", { name: "Interview" }).getByRole("timer")).toHaveText(/^4[45]:\d\d$/);
  await expect(page.getByRole("tab", { name: "Editorial" })).toHaveCount(0);
  const title = (await page.getByRole("heading", { level: 1 }).innerText()).replace(/^\d+\. /, "");
  await write(page, "SELECT 1 AS name, 2 AS id;");
  await button(page, "Run").click();
  await expect(page.getByRole("table", { name: "Your output" }).getByRole("columnheader")).toHaveText(["name", "id"]);
  await write(page, solutionOf(title));
  await button(page, "Submit").click();
  await expect(page.getByRole("heading", { name: "Accepted" })).toBeVisible();

  await page.getByRole("link", { name: "Practice interview" }).click();
  await expect(page.getByText(/^Solved after 0:\d\d, with 1 try · PostgreSQL$/)).toBeVisible();
  await button(page, "End it now").click();
  await expect(page.getByRole("region", { name: "Result" })).toContainText(/^(99|100) of 100/);
  await page.getByRole("link", { name: "All interviews" }).click();
  await expect(page.getByRole("link", { name: /SQL interview.*1 of 1 problem solved/ })).toBeVisible();
  await expect(page.getByText("2 free interviews left")).toBeVisible();

  // Practicing starts without the code of the interview
  await page.goto(`/problems/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")}`);
  await expect(editor(page)).toContainText("Write your query here");

  // The other two languages
  await page.goto("/problems/customers-who-never-ordered");
  await editor(page).getByLabel("Language").selectOption({ label: "MySQL" });
  await write(page, "SELECT name, `id` FROM customers ORDER BY name LIMIT 1;");
  await button(page, "Run").click();
  await expect(page.getByRole("table", { name: "Your output" }).getByRole("cell")).toHaveText(["Ann", "1"]);
  await editor(page).getByLabel("Language").selectOption({ label: "Pandas" });
  await expect(editor(page)).toContainText("def solve(customers: pd.DataFrame, orders: pd.DataFrame)");
  await write(page, "def solve(customers, orders): return customers[~customers.id.isin(orders.customer_id)][['name']].sort_values('name')");
  await button(page, "Submit").click();
  await expect(page.getByRole("heading", { name: "Accepted" })).toBeVisible();
  await page.getByRole("link", { name: "Companies: with premium" }).click();

  // The first payment fails
  let shop = "";
  for (const [choice, news] of [
    ["Let the payment fail", "The payment failed"],
    ["Pay", "Your payment has arrived"],
  ]) {
    await button(page, "Buy one month").click();
    await expect(page.getByText("₹499.00")).toBeVisible();
    shop = new URL(page.url()).origin;
    await button(page, choice).click();
    await expect(page.getByText(news)).toBeVisible();
  }
  await expect(page.getByText(/You have premium until/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Your orders" }).getByRole("listitem")).toHaveText([/Paid/, /Failed/]);

  await page.getByRole("link", { name: "Problems", exact: true }).click();
  await page.getByLabel("Company").selectOption("Globex");
  await expect(page).toHaveURL(/company=Globex/);
  // Not the link of the daily problem, which can be the same one
  await page.locator(".row-list").getByRole("link", { name: /Customers Who Never Ordered/ }).click();
  await expect(page.getByRole("link", { name: "Hooli" })).toBeVisible();
  await page.goto("/interviews");
  await page.getByLabel("Company").selectOption("Acme");
  await button(page, "Start the interview").click();
  await expect(page.getByRole("heading", { name: "Coding interview for Acme" })).toBeVisible();
  await button(page, "End it now").click();
  await expect(page.getByText("0 of 2 problems solved.")).toBeVisible();

  // Without the money, premium ends
  await page.goto(shop);
  await page.getByRole("button", { name: new RegExp(`^Refund ${name}@`) }).click();
  await expect(page.getByRole("button", { name: new RegExp(`^Refund ${name}@`) })).toHaveCount(0);
  await page.goto("/premium");
  await expect(page.getByRole("region", { name: "Your orders" }).getByRole("listitem")).toHaveText([/Refunded/, /Failed/]);
  await expect(page.getByText(/You have premium until/)).toHaveCount(0);
  expect(errors).toEqual([]);
});
