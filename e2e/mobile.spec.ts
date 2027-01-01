import { expect, test } from "@playwright/test";

import { editor, register, write } from "./helpers";

test("a problem about mobile apps can be solved with Kotlin, in color", async ({ page }) => {
  await register(page);
  await page.goto("/lists");
  await page.getByRole("link", { name: /^Mobile Engineer/ }).click();
  await page.getByRole("button", { name: /^Fast enough/ }).click();
  await page.getByRole("link", { name: /Sixteen Milliseconds/ }).click();
  await expect(page).toHaveURL(/\/problems\/sixteen-milliseconds/);

  await editor(page).getByLabel("Language").selectOption("KOTLIN");
  await expect(editor(page)).toContainText("class FrameMeter(rate: Int)");
  // A language that the editor doesn't know has only one color
  const colors = () => page.locator(".view-line span span").evaluateAll((spans) => new Set(spans.map((span) => getComputedStyle(span).color)).size);
  await expect.poll(colors).toBeGreaterThan(1);

  const solution = (limit: string) => `class FrameMeter(rate: Int) { val period = 1_000_000 / rate; val all = mutableListOf<Int>()
fun frame(micros: Int): Boolean { all.add(micros); return micros ${limit} period }
fun dropped() = all.sumOf { (it - 1) / period }
fun worst(count: Int) = all.takeLast(count).maxOrNull() ?: 0
fun isSmooth(percent: Int) = all.count { it <= period } * 100 >= percent * all.size }`;
  await write(page, solution("<"));
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wrong answer" })).toBeVisible({ timeout: 30_000 });
  await write(page, solution("<="));
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Accepted" })).toBeVisible({ timeout: 30_000 });
});
