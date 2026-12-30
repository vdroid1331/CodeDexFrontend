import { expect, test } from "@playwright/test";

import { button, editor } from "./helpers";

test("scope lines can be turned off, also in the classic view", async ({ page }) => {
  await page.goto("/problems/maximum-subarray");
  const lines = editor(page).locator(".core-guide");
  const classicLines = page.locator("#codeEditor .ace_indent-guide");
  const toggle = page.getByLabel("Scope lines");
  await expect(lines.first()).toBeAttached();

  await button(page, "Editor settings").click();
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(lines).toHaveCount(0);

  await page.reload();
  await expect(editor(page)).toContainText("class Solution");
  await expect(lines).toHaveCount(0);
  await button(page, "Classic view").click();
  await expect(page.locator("#codeEditor")).toContainText("class Solution");
  await expect(classicLines).toHaveCount(0);

  await button(page, "New editor").click();
  await button(page, "Editor settings").click();
  await toggle.check();
  await expect(lines.first()).toBeAttached();
  await button(page, "Classic view").click();
  await expect(classicLines.first()).toBeAttached();
});
