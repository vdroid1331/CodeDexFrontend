import { expect, type Page, test } from "@playwright/test";

const MAIL_URL = process.env.E2E_MAIL_URL ?? "http://localhost:8025";
const PASSWORD = "only for this check";

// Without indentation, because the editor adds its own while text is typed
const WRONG = "class Solution: maxSubArray = lambda self, nums: max(nums)";
const RIGHT = `from itertools import accumulate
class Solution: maxSubArray = lambda self, nums: max(accumulate(nums, lambda best, num: max(num, best + num)))`;

async function register(page: Page) {
  const username = `e2e${Date.now()}${test.info().parallelIndex}`;
  const email = `${username}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  let link = "";
  await expect(async () => {
    const mail = await page.request.get(`${MAIL_URL}/view/latest.txt?query=to:${email}`);
    link = (await mail.text()).match(/\/verify-email#token=[\w-]+/)?.[0] ?? "";
    expect(link).not.toBe("");
  }).toPass();
  await page.goto(link);
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page.getByRole("heading", { name: "Your account is ready" })).toBeVisible();
  await page.getByRole("banner").getByRole("link", { name: "Log in" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Problems" })).toBeVisible();
  return username;
}

const editor = (page: Page) => page.getByRole("region", { name: "Code", exact: true });

async function write(page: Page, code: string) {
  await editor(page).locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

test("sign up, get it wrong, submit again from the submission, and solve it", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const username = await register(page);

  // Set now, gone after a reload
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("maximum subarray");
  await page.getByRole("link", { name: /^Maximum Subarray/ }).click();

  await editor(page).getByLabel("Language").selectOption("PYTHON");
  await write(page, WRONG);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wrong answer" })).toBeVisible();

  // Work on something else, which must not be lost
  await write(page, "# my draft");
  await editor(page).getByLabel("Language").selectOption("CPP");

  await page.getByRole("tab", { name: "Submissions" }).click();
  await page.getByRole("tabpanel").getByRole("link", { name: /Wrong answer/ }).click();
  await expect(page).toHaveURL(/\/submissions\/[0-9a-f]{24}$/);
  await expect(page.getByRole("heading", { name: "Wrong answer" })).toBeVisible();
  await expect(editor(page)).toContainText("max(nums)");

  let submitted = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/v1/submissions")) submitted++;
  });
  await page.getByRole("button", { name: "Edit and submit again" }).click();
  await expect(page).toHaveURL(/\/problems\/maximum-subarray$/);
  await expect(editor(page).getByLabel("Language")).toHaveValue("PYTHON");
  await expect(editor(page)).toContainText("max(nums)");
  await page.getByRole("button", { name: "Bring back my draft" }).click();
  await expect(editor(page)).toContainText("# my draft");
  expect(submitted).toBe(0);

  await write(page, RIGHT);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Accepted" })).toBeVisible();
  expect(submitted).toBe(1);

  await page.getByRole("link", { name: "Problems" }).click();
  await page.getByLabel("Progress").selectOption("solved");
  await expect(page.getByText("1 problem", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Solved.*Maximum Subarray/ })).toBeVisible();

  await page.getByRole("button", { name: `Account of ${username}` }).click();
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByText("2 submissions on 1 day in the last year")).toBeVisible();
  await expect(page.getByRole("link", { name: /Maximum Subarray/ })).toBeVisible();

  expect(await page.evaluate(() => "notReloaded" in window)).toBe(true);
  expect(errors).toEqual([]);
});

test("a reload after submitting again keeps the new changes", async ({ page }) => {
  await register(page);
  await page.goto("/problems/maximum-subarray");
  await editor(page).getByLabel("Language").selectOption("PYTHON");
  await write(page, WRONG);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("link", { name: "View this submission" }).click();
  await page.getByRole("button", { name: "Edit and submit again" }).click();
  await write(page, "# changed");
  await expect(editor(page)).toContainText("# changed");
  await page.reload();
  await expect(editor(page)).toContainText("# changed");
  await expect(editor(page)).not.toContainText("max(nums)");

  await page.goto("/submissions/000000000000000000000000");
  await expect(page.getByRole("alert")).toBeVisible();
});

test("guests are asked to log in to see submissions", async ({ page }) => {
  await page.goto("/submissions/000000000000000000000000");
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe("/submissions/000000000000000000000000");
});

test("pages fit on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const username = await register(page);
  for (const path of ["/", "/problems", "/submissions", "/settings", `/u/${username}`, "/problems/maximum-subarray"]) {
    await page.goto(path);
    await expect(page.getByRole("status").filter({ hasText: "Loading…" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
});

// One test, because the gateway limits how many accounts can be made in a minute
test("submissions, solved problems and devices come in pages", async ({ page }) => {
  const username = await register(page);
  // Judging this many for real would take minutes
  await page.route(/\/api\/v1\/submissions\?/, (route) => {
    const query = new URL(route.request().url()).searchParams;
    const [current, limit, total] = [Number(query.get("page")), Number(query.get("limit")), query.has("status") ? 1 : 45];
    const count = Math.max(0, Math.min(limit, total - (current - 1) * limit));
    const data = Array.from({ length: count }, (_, i) => ({
      submissionId: String((current - 1) * limit + i).padStart(24, "0"),
      problemId: "0".repeat(24),
      language: "CPP",
      status: "WA",
      createdAt: new Date().toISOString(),
    }));
    return route.fulfill({ json: { success: true, data, pagination: { page: current, limit, total, totalPages: Math.ceil(total / limit) } } });
  });
  const rows = page.getByRole("link", { name: /Wrong answer/ });

  await page.getByRole("link", { name: "Submissions" }).click();
  await expect(page.getByText("45 submissions")).toBeVisible();
  await expect(rows).toHaveCount(20);
  await page.getByRole("link", { name: "Last" }).click();
  await expect(page).toHaveURL(/page=3$/);
  await expect(rows).toHaveCount(5);
  await page.goBack();
  await expect(rows).toHaveCount(20);
  await page.goForward();
  await page.getByLabel("Verdict").selectOption("WA");
  await expect(page).toHaveURL(/\?status=WA$/); // back on the first page
  await expect(rows).toHaveCount(1);

  // Next to the editor, where the address belongs to the problem
  await page.goto("/problems/maximum-subarray");
  await page.getByRole("tab", { name: "Submissions" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await expect(page).toHaveURL(/\/maximum-subarray$/);

  // The solved problems of a profile
  const pageOf = (url: string) => Number(new URL(url).searchParams.get("page"));
  const pagination = (page: number) => ({ page, limit: 10, total: 12, totalPages: 2 });
  const listOf = <Item>(page: number, item: (i: number) => Item) => Array.from({ length: page === 1 ? 10 : 2 }, (_, i) => item((page - 1) * 10 + i));

  await page.route(/\/api\/v1\/activity\//, (route) => {
    const current = pageOf(route.request().url());
    const solved = listOf(current, (i) => ({ problemId: String(i).padStart(24, "0"), solvedAt: new Date().toISOString() }));
    return route.fulfill({ json: { success: true, data: { days: [], solved }, pagination: pagination(current) } });
  });
  await page.goto(`/u/${username}`);
  const solved = page.getByRole("link", { name: /^Problem .*just now/ });
  await expect(solved).toHaveCount(10);
  await page.getByRole("link", { name: "Next" }).click();
  await expect(solved).toHaveCount(2);
  await expect(page).toHaveURL(/\?page=2$/);

  // The devices in the settings
  await page.route(/\/api\/v1\/auth\/sessions\?/, (route) => {
    const current = pageOf(route.request().url());
    const date = new Date().toISOString();
    const data = listOf(current, (i) => ({ id: String(i), userAgent: "Firefox", createdAt: date, lastUsedAt: date, current: i === 0 }));
    return route.fulfill({ json: { success: true, data, pagination: pagination(current) } });
  });
  await page.goto("/settings");
  const devices = page.getByRole("listitem").filter({ hasText: "Firefox" });
  await expect(devices).toHaveCount(10);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(devices).toHaveCount(2);
});
