import { expect, type Page, test } from "@playwright/test";

import { button, editor, inDialog, makeAdmin, register, write } from "./helpers";

async function writeInto(page: Page, label: string, code: string) {
  await page.getByRole("group", { name: label }).locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

test("a setter writes a problem, an admin publishes it, a user solves it, and all of it is in the audit log", async ({ page: admin, browser }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  const setter = await (await browser.newContext()).newPage();
  for (const page of [admin, setter]) page.on("pageerror", (error) => errors.push(error.message));

  const setterName = await register(setter);
  const adminName = await register(admin);
  await admin.goto("/admin");
  await expect(admin.getByRole("heading", { name: "You can't open this page" })).toBeVisible();

  await makeAdmin(admin, adminName);
  await admin.goto("/admin");
  await expect(admin.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  // The second one gets a role in the panel
  await admin.getByRole("link", { name: "Users" }).click();
  await admin.getByRole("searchbox").fill(setterName);
  await admin.keyboard.press("Enter");
  await admin.getByRole("link", { name: setterName }).click();
  await admin.getByLabel("Problem setter").check();
  await button(admin, "Save the roles").click();
  await inDialog(admin, "Change").click();
  await expect(admin.getByRole("dialog")).toHaveCount(0);

  // A problem, with outputs from its solution
  const title = `Double it ${Date.now()}`;
  await setter.goto("/admin");
  await button(setter, "New problem").click();
  await setter.getByRole("dialog").getByLabel("Title").fill(title);
  await button(setter, "Create the draft").click();
  await expect(setter.getByRole("heading", { name: title })).toBeVisible();
  await setter.getByRole("textbox", { name: /^Statement/ }).fill("Print the number **twice as large**.");
  await expect(setter.getByLabel("Preview of the statement").getByText("twice as large")).toBeVisible();

  await setter.getByRole("tab", { name: "Code" }).click();
  await button(setter, "Python").click();
  await button(setter, "Add Python").click();
  await writeInto(setter, "What users start with", "def double(n): pass");
  await writeInto(setter, "After the solution", "print(double(int(input())))");
  await writeInto(setter, "Reference solution", "def double(n): return n * 2");
  // What isn't saved survives a reload
  await expect(setter.getByText("Not saved yet")).toBeVisible();
  await setter.waitForTimeout(500);
  await setter.reload();
  await expect(setter.getByText("Not saved yet")).toBeVisible();
  await button(setter, "Save").click();
  await expect(setter.getByText("Not saved yet")).toHaveCount(0);

  await setter.getByRole("tab", { name: "Tests" }).click();
  for (const [i, input] of ["4", "-7"].entries()) {
    await button(setter, "Add a test").click();
    await setter.getByRole("dialog").getByLabel("Input").fill(input);
    await button(setter, "Save the test").click();
    await expect(setter.getByRole("row")).toHaveCount(i + 2);
  }
  await button(setter, "Generate outputs").click();
  await inDialog(setter, "Generate 2 outputs").click();
  await expect(setter.getByRole("cell", { name: "-14" })).toBeVisible();

  await setter.getByRole("tab", { name: "Checks and publishing" }).click();
  await expect(button(setter, "Ask for a review")).toBeDisabled();
  await button(setter, "Check the solutions").click();
  await expect(setter.getByText("2 of 2 tests")).toBeVisible();
  await expect(setter.getByRole("button", { name: /^Publish/ })).toHaveCount(0);
  await button(setter, "Ask for a review").click();
  await inDialog(setter, "Ask for a review").click();
  await expect(setter.getByText("In review")).toBeVisible();
  const id = new URL(setter.url()).pathname.split("/").at(-1);
  expect((await setter.request.get(`/api/v1/problems/${id}`)).status()).toBe(404);

  // Every version can be compared
  await setter.getByRole("tab", { name: "History" }).click();
  await button(setter, "Compare version 1").click();
  await expect(setter.getByLabel("Comparison").getByText("Samples: 1")).toBeVisible();

  await admin.getByRole("link", { name: "Problems" }).last().click();
  await admin.getByLabel("Status").selectOption("In review");
  await admin.getByRole("link", { name: title }).click();
  await admin.getByRole("tab", { name: "Checks and publishing" }).click();
  // First for a contest, which nobody else can see
  await button(admin, "Reserve for a contest").click();
  await inDialog(admin, "Reserve").click();
  await expect(admin.getByText("Reserved", { exact: true })).toBeVisible();
  expect((await setter.request.get(`/api/v1/problems/${id}`)).status()).toBe(404);
  await admin.getByRole("button", { name: /^Publish version/ }).click();
  await inDialog(admin, "Publish").click();
  await expect(admin.getByText("Users see the latest version.")).toBeVisible();

  const solve = async () => {
    await editor(setter).getByLabel("Language").selectOption("PYTHON");
    await write(setter, "def double(n): return n + n");
    await button(setter, "Submit").click();
  };
  await setter.goto(`/problems/${id}`);
  await solve();
  await expect(setter.getByRole("heading", { name: "Accepted" })).toBeVisible();

  // Share the solution, which a moderator doesn't like
  await setter.goto("/submissions");
  await setter.getByRole("link", { name: new RegExp(title) }).first().click();
  await setter.getByRole("link", { name: "Share this solution" }).click();
  await setter.getByLabel("Title", { exact: true }).fill(`${title} fast`);
  await expect(setter.getByRole("textbox", { name: "Text" })).toHaveValue(/return n \+ n/);
  await button(setter, "Post").click();
  await expect(setter.getByRole("heading", { name: `${title} fast` })).toBeVisible();
  await admin.goto(new URL(setter.url()).pathname);
  await button(admin, "Vote up").click();
  await expect(admin.getByLabel("Score 1")).toBeVisible();
  await button(admin, "Report").click();
  await admin.getByLabel("Insults or hate").check();
  await inDialog(admin, "Send the report").click();
  await inDialog(admin, "Done").click();
  await admin.goto("/admin/reports");
  const reported = admin.getByRole("listitem", { name: `Reported post by ${setterName}` });
  await expect(reported).toContainText("abuse");
  await reported.getByRole("button", { name: "Hide…" }).click();
  await admin.getByRole("dialog").getByLabel(/^Warning to/).fill("Please be kind");
  await inDialog(admin, "Hide it").click();
  await expect(reported).toHaveCount(0);
  await setter.reload();
  await expect(setter.getByText("A moderator has hidden this post")).toBeVisible();
  await expect(setter.getByRole("alert")).toContainText("Please be kind");
  await button(setter, "I understand").click();
  await expect(setter.getByText("Please be kind")).toHaveCount(0);
  await setter.goto(`/problems/${id}`);

  // Judge it again
  await admin.goto(`/admin/submissions?problem=${id}`);
  await expect(admin.getByText("1 submission", { exact: true })).toBeVisible();
  await button(admin, "Judge many again").click();
  await inDialog(admin, "Judge 1 again").click();
  await expect(admin.getByRole("row", { name: new RegExp(`${title}.*1 of 1`) })).toBeVisible();

  // The code of a problem can be made from its method
  await setter.goto("/admin");
  await button(setter, "New problem").click();
  await setter.getByRole("dialog").getByLabel("Title").fill(`${title} again`);
  await button(setter, "Create the draft").click();
  await setter.getByRole("tab", { name: "Code" }).click();
  await setter.getByLabel("Name of the method").fill("delete");
  await setter.getByLabel("Name of parameter 1").fill("rows");
  await expect(setter.getByText("This name has a meaning in one of the languages")).toBeVisible();
  await setter.getByLabel("Name of the method").fill("doubled");
  await setter.getByLabel("Type of parameter 1").selectOption("int[][]");
  await setter.getByLabel("Type of the answer").selectOption("int[][]");
  for (const [language, code] of [
    ["TypeScript", "function doubled(rows: number[][]): number[][] { return rows.map((row) => row.map((x) => 2 * x)); }"],
    ["C++", "class Solution { public: vector<vector<int>> doubled(vector<vector<int>>& rows) { for (auto& row : rows) for (int& x : row) x *= 2; return rows; } };"],
    ["C", "int** doubled(int** rows, int rowsSize, int* rowsColSize, int* returnSize, int** returnColumnSizes) { for (int i = 0; i < rowsSize; i++) for (int j = 0; j < rowsColSize[i]; j++) rows[i][j] *= 2; *returnSize = rowsSize; *returnColumnSizes = rowsColSize; return rows; }"],
    ["Go", "func doubled(rows [][]int) [][]int { for _, row := range rows { for i := range row { row[i] *= 2 } }; return rows }"],
  ]) {
    await button(setter, language).click();
    await button(setter, `Add ${language}`).click();
    await expect(setter.getByRole("group", { name: "What users start with" })).toContainText("doubled");
    await writeInto(setter, "Reference solution", code);
  }
  await button(setter, "Save").click();
  await expect(setter.getByText("Not saved yet")).toHaveCount(0);
  await setter.getByRole("tab", { name: "Tests" }).click();
  await button(setter, "Add a test").click();
  await setter.getByRole("dialog").getByLabel("Input").fill("2\n2\n1 -2\n1\n5");
  await setter.getByRole("dialog").getByLabel(/output/i).fill("[[2,-4],[10]]");
  await button(setter, "Save the test").click();
  await expect(setter.getByRole("row")).toHaveCount(2);
  await setter.getByRole("tab", { name: "Checks and publishing" }).click();
  await button(setter, "Check the solutions").click();
  await expect(setter.getByText("1 of 1 test")).toHaveCount(4);
  await setter.goto(`/problems/${id}`);

  // Everything can be turned off
  await admin.goto("/admin/settings");
  await admin.getByLabel("Maintenance").check();
  await admin.getByLabel("AI feedback").uncheck();
  await button(admin, "Save").click();
  await inDialog(admin, "Start").click();
  await expect(admin.getByText(/^Saved/)).toBeVisible();
  try {
    await expect(async () => {
      await setter.reload();
      await expect(setter.getByText("CodeDex is being maintained")).toBeVisible({ timeout: 2000 });
    }).toPass();
    await setter.waitForTimeout(3500); // until all services know
    await solve();
    await expect(setter.getByText("CodeDex is being worked on. Please try again later.")).toBeVisible();
  } finally {
    await admin.goto("/admin/ai");
    await expect(admin.getByText("AI feedback is turned off")).toBeVisible();
    await admin.goto("/admin/settings");
    await admin.getByLabel("Maintenance").uncheck();
    await admin.getByLabel("AI feedback").check();
    await button(admin, "Save").click();
    await expect(admin.getByText(/^Saved/)).toBeVisible();
  }

  await admin.goto("/admin/judge");
  await expect(admin.getByText("Healthy")).toBeVisible();

  // It leaves the list, and stays readable
  await admin.goto(`/admin/problems/${id}?tab=publish`);
  await button(admin, "Archive").click();
  await inDialog(admin, "Archive").click();
  await expect(button(admin, "Archive")).toHaveCount(0);
  await setter.goto(`/problems/${id}`);
  await expect(setter.getByText("Archived: takes no submissions")).toBeVisible();

  await admin.goto(`/admin/audit?target=problem:${id}`);
  for (const action of ["create", "save", "add-test", "generate-outputs", "request-review", "reserve", "publish", "archive"]) {
    await expect(admin.getByRole("cell", { name: `problem.${action}`, exact: true }).first()).toBeVisible();
  }
  await expect(admin.getByRole("row", { name: new RegExp(`${setterName}.*problem.request-review`) })).toBeVisible();
  await expect(admin.getByRole("row", { name: new RegExp(`${adminName}.*problem.publish`) })).toBeVisible();
  const download = admin.waitForEvent("download");
  await button(admin, "Download as CSV").click();
  expect((await download).suggestedFilename()).toMatch(/^audit-log-.*\.csv$/);

  await admin.setViewportSize({ width: 375, height: 812 });
  for (const path of ["dashboard", "problems", "contests", `problems/${id}`, `problems/${id}?tab=code`, `problems/${id}?tab=tests`, "submissions", "rejudges", "reports", "users", "judge", "ai", "settings", "audit"]) {
    await admin.goto(`/admin/${path}`);
    await expect(admin.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(admin.getByRole("status").filter({ hasText: "Loading…" })).toHaveCount(0);
    expect(await admin.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
  expect(errors).toEqual([]);
});
