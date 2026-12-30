import { expect, test } from "@playwright/test";

test("a long study plan leads to its sections", async ({ page }) => {
  await page.goto("/lists?search=SQL+from+Zero");
  await page.getByRole("link", { name: /SQL from Zero/ }).click();
  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(sections.getByRole("link")).toHaveCount(5);
  await page.getByRole("link", { name: "Last" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await sections.getByRole("link", { name: /^Windows/ }).click();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Windows" })).toBeInViewport();
});
