import { expect, test } from "@playwright/test";

import { editor, register, signUp, write } from "./helpers";

// Without indentation, because the editor adds its own while text is typed
const WRONG = "class Solution: maxSubArray = lambda self, nums: max(nums)";
const RIGHT = `from itertools import accumulate
class Solution: maxSubArray = lambda self, nums: max(accumulate(nums, lambda best, num: max(num, best + num)))`;

test("sign up, get it wrong, submit again from the submission, and solve it", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const username = await signUp(page);

  // Set now, gone after a reload
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("53. max");
  await page.getByRole("link", { name: /^53\. Maximum Subarray/ }).click();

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
  await expect(page.getByText(/passed · slowest \d+ ms · [\d.]+ MB/)).toBeVisible();

  // Closed at first, because names can already give something away
  const next = page.getByRole("region", { name: "Try next" }).getByRole("link");
  await expect(next.first()).toBeVisible();
  const similar = page.getByRole("tabpanel").getByRole("group").filter({ hasText: "Similar problems" });
  await expect(similar.getByRole("link")).toHaveCount(0);
  await similar.getByText("Similar problems").click();
  await expect(similar.getByRole("link").first()).toBeVisible();

  await page.getByRole("button", { name: "Problem list" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Problem list" }).click();
  await page.getByLabel("Progress").selectOption("solved");
  await expect(page.getByText("1 problem", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Solved.*Maximum Subarray/ })).toBeVisible();

  await page.getByRole("button", { name: `Account of ${username}` }).click();
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByText("2 submissions on 1 day in the last year")).toBeVisible();
  await expect(page.getByRole("link", { name: /Maximum Subarray/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Streaks" }).getByText("1 day", { exact: true })).toHaveCount(2);
  await expect(page.getByRole("listitem").filter({ hasText: "First solve" })).toContainText("Earned");
  await expect(page.getByRole("listitem").filter({ hasText: "Ten down" })).toContainText("1 / 10");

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
  for (const path of ["/", "/problems", "/submissions", "/lists", "/lists?kind=mine", "/notes", "/settings", `/u/${username}`, "/interviews", "/stories", "/stories/new", "/premium", "/problems/maximum-subarray", "/problems/a-conflict-with-a-colleague", "/problems/customers-who-never-ordered"]) {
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

test("says what went wrong, and shows everything about a sample test", async ({ page }) => {
  await register(page);
  await page.goto("/problems/maximum-subarray");
  await editor(page).getByLabel("Language").selectOption("PYTHON");
  const result = page.getByRole("tabpanel").filter({ has: page.getByRole("status") });
  const submit = async (method: string, verdict: string) => {
    await write(page, `class Solution: maxSubArray = lambda self, nums: ${method}`);
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(result.getByRole("heading", { name: verdict })).toBeVisible();
  };

  await submit("5", "Wrong answer");
  await expect(result).toContainText("Wrong output on sample test 1");
  await expect(result).toContainText(/Input.*-2 1 -3 4.*Your output.*5.*Expected output.*6/s);

  await submit("nums[99]", "Runtime error");
  await expect(result).toContainText(/Crashed on sample test 1.*Error.*IndexError.*Input.*-2 1 -3 4/s);

  await submit("max(nums) if len(nums) != 9 else max(iter(int, 1))", "Time limit exceeded");
  await expect(result).toContainText(/Took longer than 4 s on sample test 1.*Input.*-2 1 -3 4/s);

  // The third test is the first hidden one. Its input stays a secret
  await submit("{9: 6, 1: 5}[len(nums)]", "Runtime error");
  await expect(result).toContainText("Crashed on hidden test 3");
  await expect(result).not.toContainText("Input");
});

test("a script in Bash, also in the classic view", async ({ page }) => {
  await register(page);
  await page.goto("/problems/pages-that-fail");
  await expect(editor(page).getByLabel("Language").getByRole("option")).toHaveText(["Bash"]);
  await expect(editor(page)).toContainText("# Read access.log");
  await write(page, "cat acces.log");
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Runtime error" }).or(page.getByRole("heading", { name: "Wrong answer" }))).toBeVisible();
  await write(page, "awk '$2 >= 500 { n[$1]++ } END { for (p in n) print n[p], p }' access.log | sort -k1,1nr -k2");
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Accepted" })).toBeVisible();
  await page.getByRole("button", { name: "Classic view" }).click();
  await expect(page.locator("#codeEditor")).toContainText("access.log");
});
