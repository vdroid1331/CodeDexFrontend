import { expect, test } from "@playwright/test";

import { button, editor, register, write } from "./helpers";

const RIGHT = `from itertools import accumulate
class Solution: maxSubArray = lambda self, nums: max(accumulate(nums, lambda best, num: max(num, best + num)))`;

test("two users write one solution together", async ({ browser }) => {
  test.setTimeout(180_000); // it takes a while to notice a lost connection
  const errors: string[] = [];
  const contexts = [await browser.newContext(), await browser.newContext()];
  const [ann, bob] = await Promise.all(contexts.map((context) => context.newPage()));
  for (const page of [ann, bob]) {
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("dialog", (dialog) => dialog.accept());
  }
  const annName = await register(ann);
  const bobName = await register(bob);

  await ann.goto("/problems/maximum-subarray");
  await editor(ann).getByLabel("Language").selectOption("PYTHON");
  await write(ann, "# from ann");
  await button(ann, "Code together").click();
  await expect(ann).toHaveURL(/\/pair\/[\w-]{22}$/);
  await expect(editor(ann)).toContainText("# from ann");
  await bob.goto(ann.url());
  await expect(editor(bob)).toContainText("# from ann");
  for (const page of [ann, bob]) await expect(page.getByRole("list", { name: "In this room" }).getByRole("listitem")).toHaveCount(2);

  // Both write, and each sees the cursor of the other
  await editor(bob).locator(".view-lines").click();
  await bob.keyboard.press("End");
  await bob.keyboard.type(" and bob");
  await expect(editor(ann)).toContainText("# from ann and bob");
  await expect(editor(ann).locator(".yRemoteSelectionHead")).toHaveCount(1);
  await editor(ann).locator(".view-lines").click();
  await ann.keyboard.press("Home");
  await ann.keyboard.type("## ");
  await expect(editor(bob)).toContainText("## # from ann and bob");
  // Undoing leaves what the other wrote
  await ann.keyboard.press("ControlOrMeta+z");
  await expect(editor(bob)).not.toContainText("##");
  await expect(editor(bob)).toContainText("# from ann and bob");

  // Without a connection, both go on
  await contexts[1].setOffline(true);
  await expect(bob.getByText("No connection.")).toBeVisible({ timeout: 60_000 });
  await bob.keyboard.type("!");
  await ann.keyboard.type("@");
  await contexts[1].setOffline(false);
  for (const page of [ann, bob]) await expect(editor(page)).toContainText(/@.*from\sann\sand\sbob!/, { timeout: 30_000 });

  await write(bob, RIGHT);
  await expect(editor(ann)).toContainText("accumulate(nums");
  await button(ann, "Submit").click();
  await expect(ann.getByRole("heading", { name: "Accepted" })).toBeVisible();
  await expect(bob.getByText(`${annName} submitted this`)).toBeVisible();
  await expect(bob.getByRole("heading", { name: "Accepted" })).toBeVisible();
  await editor(bob).getByLabel("Language").selectOption("CPP");
  await expect(editor(ann).getByLabel("Language")).toHaveValue("CPP");
  await expect(editor(ann)).toContainText("class Solution");
  await expect(button(bob, "Close the room")).toHaveCount(0);
  await expect(bob.getByRole("list", { name: "In this room" })).toContainText(`${bobName} (you)`);

  await button(ann, "Close the room").click();
  await expect(bob.getByRole("heading", { name: "This room was closed" })).toBeVisible();
  await bob.reload();
  await expect(bob.getByRole("heading", { name: "You can't join this room" })).toBeVisible();
  expect(errors).toEqual([]);
});
