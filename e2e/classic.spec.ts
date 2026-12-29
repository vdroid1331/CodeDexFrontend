import { expect, test } from "@playwright/test";

import { button, editor } from "./helpers";

test("the classic view opens, is remembered, and leads back", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/problems/maximum-subarray");
  await editor(page).getByLabel("Language").selectOption("PYTHON");
  await button(page, "Classic view").click();
  const classic = page.locator("#codeEditor");
  await expect(classic).toContainText("class Solution");
  await classic.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("# written in the classic view");

  await page.reload();
  await expect(classic).toContainText("# written in the classic view");

  await button(page, "New editor").click();
  await expect(editor(page)).toContainText("# written in the classic view");
  expect(errors).toEqual([]);
});
