import { expect, test } from "@playwright/test";

import { editor, register, write } from "./helpers";

test("a problem about machine learning has formulas, and can be solved with PyTorch", async ({ page }) => {
  await register(page);
  await page.goto("/lists");
  await page.getByRole("region", { name: "AI and machine learning" }).getByRole("link", { name: /^Deep Learning(?! Techniques)/ }).click();
  await page.getByRole("link", { name: /Softmax Without Overflow/ }).click();
  await expect(page).toHaveURL(/\/problems\/softmax-without-overflow/);
  // The formula, and the same for screen readers
  await expect(page.locator(".ws-formula .katex-html")).toBeVisible();
  await expect(page.locator(".ws-formula math")).toHaveCount(1);

  const language = editor(page).getByLabel("Language");
  await expect(language.getByRole("option")).toHaveText(["Python", "PyTorch"]);
  await language.selectOption("PYTORCH");
  await expect(editor(page)).toContainText("import torch");
  await write(page, "softmax = lambda x: x.exp() / x.exp().sum(1, keepdim=True)");
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wrong answer" })).toBeVisible({ timeout: 30_000 });
  await write(page, "softmax = lambda x: x.softmax(1)");
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Accepted" })).toBeVisible({ timeout: 30_000 });
});

test("a step of the course about language models opens in PyTorch, its only language", async ({ page }) => {
  await register(page);
  await page.goto("/lists");
  await page.getByRole("region", { name: "AI and machine learning" }).getByRole("link", { name: /^Build an LLM from Scratch/ }).click();
  await page.getByRole("button", { name: /^Attention/ }).click();
  await page.getByRole("link", { name: /Batched Attention Scores/ }).click();
  await expect(page).toHaveURL(/\/problems\/batched-attention-scores/);
  await expect(editor(page).getByLabel("Language").getByRole("option")).toHaveText(["PyTorch"]);
  await expect(editor(page)).toContainText("import torch");
  await write(page, "heads = lambda x, n: x.unflatten(2, (n, -1)).transpose(1, 2)\nattention_scores = lambda q, k, num_heads: heads(q, num_heads) @ heads(k, num_heads).mT / (q.shape[2] / num_heads) ** 0.5");
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Accepted" })).toBeVisible({ timeout: 30_000 });
});
