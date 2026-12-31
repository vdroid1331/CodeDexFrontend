import { expect, type Page, test } from "@playwright/test";

const drawer = (page: Page) => page.getByRole("dialog", { name: "Problem list" });
const rows = (page: Page) => drawer(page).getByRole("list", { name: "Problems" }).getByRole("link");
const numbers = async (page: Page) => (await rows(page).allTextContents()).map((text) => Number.parseInt(text));

test("the list next to a problem adds pages above and below", async ({ page }) => {
  // There are only a few sample problems, so make the pages small
  await page.route(/\/api\/v1\/problems\?.*limit=50/, (route) => route.continue({ url: route.request().url().replace("limit=50", "limit=5") }));
  await page.goto("/problems/fewest-edits-between-words"); // 10009
  await page.getByRole("button", { name: "Problem list" }).click();

  const current = drawer(page).locator("[aria-current=page]");
  await expect(current).toHaveText(/^10009\. /);
  await expect(current).toBeInViewport();
  // It fills the window by itself, in both directions
  await expect(rows(page).first()).toHaveText(/^53\. /);
  await expect(current).toBeInViewport();
  // In the colors of the others, the other way round. It is the tenth, which has a stripe
  const color = await rows(page).first().evaluate((element) => getComputedStyle(element).color);
  await expect(current).toHaveCSS("background-color", color);

  await expect(async () => {
    await rows(page).last().scrollIntoViewIfNeeded();
    expect((await numbers(page)).at(-1)).toBeGreaterThanOrEqual(10038);
  }).toPass();
  const all = await numbers(page);
  expect(all).toEqual([...new Set(all)].sort((a, b) => a - b));

  await rows(page).filter({ hasText: "10038." }).click();
  await expect(page).toHaveURL(/\/problems\/pages-that-fail$/);
  await expect(drawer(page)).toHaveCount(0);
});

test("previous, next and random stay within the list", async ({ page }) => {
  await page.goto("/problems/average-of-every-window");
  await page.getByRole("link", { name: "Next problem" }).click();
  await expect(page).toHaveURL(/\/numbers-in-both-lists$/);
  await page.getByRole("link", { name: "Previous problem" }).click();
  await expect(page).toHaveURL(/\/average-of-every-window$/);

  // The shortcut also works in the editor
  await page.getByRole("region", { name: "Code", exact: true }).locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+]");
  await expect(drawer(page)).toBeVisible();
  await drawer(page).getByRole("button", { name: "Filters" }).click();
  await drawer(page).getByLabel("Tag").selectOption("Shell");
  await expect(rows(page)).toHaveCount(1);
  await page.keyboard.press("Escape"); // first the menu, then the list
  await expect(drawer(page).getByLabel("Tag")).toHaveCount(0);
  await expect(drawer(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Random problem" }).click();
  await expect(page).toHaveURL(/\/pages-that-fail$/);
  await expect(page.getByRole("button", { name: "Next problem" })).toBeDisabled();

  await page.getByRole("button", { name: "Problem list" }).click();
  await drawer(page).getByRole("searchbox").fill("no such problem");
  await drawer(page).getByRole("button", { name: "Clear search and filters" }).click();
  await drawer(page).getByRole("button", { name: "Order" }).click();
  await drawer(page).getByRole("button", { name: "Number, highest first" }).click();
  await expect(async () => {
    const all = await numbers(page);
    expect(all[0]).toBeGreaterThanOrEqual(10038); // other tests add some
    expect(all).toEqual([...all].sort((a, b) => b - a));
  }).toPass();

  const [tab] = await Promise.all([page.waitForEvent("popup"), page.keyboard.press("Escape").then(() => page.getByRole("link", { name: "All problems in a new tab" }).click())]);
  await expect(tab.getByRole("heading", { name: "Problems" })).toBeVisible();
});
