import { expect, test } from "@playwright/test";

test("study plans are cards in groups, and some move past in a row", async ({ page }) => {
  await page.goto("/lists");
  const featured = page.getByRole("region", { name: "Featured" });
  await expect(featured.getByRole("link", { name: /^First Steps/ })).toBeVisible();
  await page.getByRole("region", { name: "SQL, Pandas and JavaScript" }).getByRole("link", { name: /^SQL from Zero/ }).click();
  await expect(page.getByRole("heading", { name: "SQL from Zero" })).toBeVisible();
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
