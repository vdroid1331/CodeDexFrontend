import { expect, test } from "@playwright/test";

test("study plans are cards in groups, and some move past in a row", async ({ page }) => {
  await page.goto("/lists");
  const featured = page.getByRole("region", { name: "Featured" });
  await expect(featured.getByRole("link", { name: /^First Steps/ })).toBeVisible();
  await page.getByRole("region", { name: "SQL, Pandas and JavaScript" }).getByRole("link", { name: /^SQL from Zero/ }).click();
  await expect(page.getByRole("heading", { name: "SQL from Zero" })).toBeVisible();
});

test("recent plans have their own tab", async ({ page }) => {
  await page.goto("/lists");
  await page.getByRole("button", { name: "Asked recently" }).click();
  await expect(page).toHaveURL(/kind=recent/);
  await expect(page.getByRole("heading", { name: "Asked recently" })).toBeVisible();
  // The samples have too few of their problems, so there are only plans after importing those of LeetCode
  const plan = page.getByRole("link", { name: /^Asked at Google/ });
  const none = page.getByText("There are no recent plans here yet.");
  await expect(plan.or(none)).toBeVisible();
  if (await none.isVisible()) return;
  await plan.click();
  await expect(page.getByRole("region", { name: "Patterns" }).getByRole("row", { name: /^Array \d+%/ })).toBeVisible();
  await page.getByRole("link", { name: "All recent plans" }).click();
  await expect(plan).toBeVisible();
});

test("a long study plan has sections that open and close", async ({ page }) => {
  await page.goto("/lists?search=SQL+from+Zero");
  await page.getByRole("link", { name: /^SQL from Zero/ }).click();
  const sections = page.locator("section[id^=section-]");
  await expect(sections).toHaveCount(5);
  // Only the first one with something to solve is open
  await expect(sections.getByRole("button", { expanded: true })).toHaveCount(1);
  const windows = sections.filter({ has: page.getByRole("button", { name: /^Windows/ }) });
  await expect(windows.getByRole("link")).toHaveCount(0);
  await windows.getByRole("button").click();
  await expect(windows.getByRole("link").first()).toBeVisible();
  const id = await windows.getAttribute("id");
  await windows.getByRole("button").click();
  await expect(windows.getByRole("link")).toHaveCount(0);

  await page.goto(`${page.url()}#${id}`);
  await page.reload();
  await expect(windows.getByRole("link").first()).toBeVisible();
  await expect(windows).toBeInViewport();
  await page.getByRole("link", { name: "Start", exact: true }).click();
  await expect(page).toHaveURL(/\/problems\//);
});
