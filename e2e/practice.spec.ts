import { expect, test } from "@playwright/test";

import { button, register } from "./helpers";

// One test, because the gateway limits how many accounts can be made in a minute
test("bookmarks, notes and a study plan that others can see", async ({ page, browser }) => {
  await register(page);
  await expect(page.getByRole("link", { name: /^Daily problem/ })).toBeVisible();
  await page.goto("/problems/maximum-subarray");

  await button(page, "Bookmark").click();
  await expect(button(page, "Bookmarked")).toBeVisible();
  await page.getByRole("tab", { name: "Notes" }).click();
  await page.getByLabel("Only you can see this").fill("Keep the best sum so far");
  // Leaving at once must not lose it
  await page.getByRole("tab", { name: "Description" }).click();
  await page.getByRole("tab", { name: "Notes" }).click();
  await expect(page.getByLabel("Only you can see this")).toHaveValue("Keep the best sum so far");
  await page.getByLabel("Only you can see this").fill("Keep the best sum");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Description" }).click();

  await button(page, "Add to a list").click();
  await page.getByLabel("Name of a new list").fill("Interview plan");
  await button(page, "Create").click();
  await expect(page.getByRole("checkbox", { name: "Interview plan" })).toBeChecked();
  await button(page, "Done").click();

  await page.goto("/problems");
  await button(page, "Bookmarked").click();
  await expect(page.getByText("1 problem", { exact: true })).toBeVisible();
  await page.goto("/notes");
  await page.getByRole("link", { name: /Keep the best sum/ }).click();
  await expect(page.getByLabel("Only you can see this")).toHaveValue("Keep the best sum");

  await page.goto("/lists?kind=mine");
  await page.getByRole("link", { name: /Interview plan/ }).click();
  await expect(page).toHaveURL(/\/lists\/[0-9a-f]{24}$/);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(page.url());
  await expect(guest.getByRole("alert")).toBeVisible(); // still private

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Section of Maximum Subarray").fill("Week 2");
  await page.getByLabel("Search for problems to add").fill("islands");
  await button(page, "Add Count the Islands").click();
  await button(page, "Move Count the Islands up").click();
  await page.getByLabel("Section of Count the Islands").fill("Week 1");
  await page.getByLabel("Everyone can see it").check();
  await button(page, "Save").click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Week 1", "Week 2"]);
  await expect(page.getByText("0 of 2 solved")).toBeVisible();

  await guest.reload();
  await expect(guest.getByRole("heading", { name: "Interview plan" })).toBeVisible();
  await expect(guest.getByRole("link", { name: /Count the Islands/ })).toBeVisible();
  await expect(guest.getByRole("link", { name: "Edit" })).toHaveCount(0);

  await page.getByRole("link", { name: "Edit" }).click();
  await button(page, "Delete this list").click();
  await button(page, "Delete").click();
  await expect(page.getByText("You have no lists yet.")).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole("alert")).toBeVisible();
});
