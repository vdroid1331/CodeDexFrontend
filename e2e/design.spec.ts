import { expect, test } from "@playwright/test";

import { button, editor, inContainer, register, write } from "./helpers";

const SLUG = "state-the-way-of-an-article";
const solution = inContainer("problem", "node", "-e", `console.log(require('./scripts/design').find(({ problem }) => problem.slug === '${SLUG}').solutions.PYTHON)`).trim();

test("a design problem has a diagram, tests for the methods, and a checklist for the rest", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  // Guests see everything but the boxes
  await page.goto(`/problems/${SLUG}`);
  const statement = page.getByRole("tabpanel").first();
  const diagram = statement.getByRole("img", { name: /^Diagram/ });
  await expect(diagram).toContainText("Published");
  await expect(statement.getByText("classDiagram")).toBeHidden();
  // Every text stays within its box
  const nodes = diagram.locator("g.node");
  await expect(nodes).not.toHaveCount(0);
  const outside = await nodes.evaluateAll((all) => all.flatMap((node) => {
    const boxes = [...node.querySelectorAll("rect, path, polygon")].map((shape) => shape.getBoundingClientRect());
    const [left, right] = [Math.min(...boxes.map((box) => box.left)), Math.max(...boxes.map((box) => box.right))];
    return [...node.querySelectorAll("text")].filter((text) => text.getBoundingClientRect().left < left || text.getBoundingClientRect().right > right).map((text) => text.textContent);
  }));
  expect(outside).toEqual([]);
  await statement.getByText("Show as text").click();
  await expect(statement.getByText("classDiagram")).toBeVisible();
  await page.getByRole("tab", { name: "Editorial" }).click();
  const checklist = page.getByRole("region", { name: "Checklist" });
  await expect(checklist.getByRole("listitem")).toHaveCount(3);
  await expect(checklist.getByRole("checkbox")).toHaveCount(0);

  await register(page);
  await page.goto(`/problems/${SLUG}`);
  await editor(page).getByLabel("Language").selectOption("PYTHON");
  await expect(editor(page)).toContainText("class ArticleFlow");
  await write(page, solution);
  await button(page, "Submit").click();
  await expect(page.getByText("Accepted").first()).toBeVisible({ timeout: 60_000 });

  // Each tick is saved at once
  await page.getByRole("tab", { name: "Editorial" }).click();
  const saved = page.waitForResponse((response) => response.request().method() === "PUT" && response.ok());
  await checklist.getByRole("checkbox").first().check();
  await saved;
  await page.reload();
  await page.getByRole("tab", { name: "Editorial" }).click();
  await expect(checklist.getByRole("checkbox").first()).toBeChecked();
  await expect(checklist).toContainText("1 of 3 ticked");
  expect(errors).toEqual([]);
});
