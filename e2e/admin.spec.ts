import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

import { button, editor, press, register, write } from "./helpers";

/** Where docker compose finds the system. */
const INFRA = process.env.E2E_INFRA ?? "../codedex-infra";

/** What an authenticator app shows. */
function codeOf(secret: string) {
  const bits = [...secret.replace(/\s/g, "")].map((char) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(char).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac("sha1", key).update(step).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1000000).padStart(6, "0");
}

async function writeInto(page: Page, label: string, code: string) {
  await page.getByRole("group", { name: label }).locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}
const inDialog = (page: Page, name: string | RegExp) => page.getByRole("dialog").getByRole("button", { name });

test("a setter writes a problem, an admin publishes it, a user solves it, and all of it is in the audit log", async ({ page: admin, browser }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  const setter = await (await browser.newContext()).newPage();
  for (const page of [admin, setter]) page.on("pageerror", (error) => errors.push(error.message));

  const setterName = await register(setter);
  const adminName = await register(admin);
  await admin.goto("/admin");
  await expect(admin.getByRole("heading", { name: "You can't open this page" })).toBeVisible();

  // The first admin is made on the server, and needs two-factor login
  execFileSync("docker", ["compose", "exec", "-T", "auth", "node", "dist/cli.js", "roles", `${adminName}@example.com`, "super-admin"], { cwd: INFRA });
  await admin.goto("/settings");
  await press(admin, "Set up", admin.locator("code"));
  await admin.getByLabel("Code").fill(codeOf(await admin.locator("code").innerText()));
  await press(admin, "Turn on", button(admin, "I saved them"));
  await button(admin, "I saved them").click();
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

  // Everything can be turned off
  await admin.goto("/admin/settings");
  await admin.getByLabel("Maintenance").check();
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
    await admin.getByLabel("Maintenance").uncheck();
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
  for (const action of ["create", "save", "add-test", "generate-outputs", "request-review", "publish", "archive"]) {
    await expect(admin.getByRole("cell", { name: `problem.${action}`, exact: true }).first()).toBeVisible();
  }
  await expect(admin.getByRole("row", { name: new RegExp(`${setterName}.*problem.request-review`) })).toBeVisible();
  await expect(admin.getByRole("row", { name: new RegExp(`${adminName}.*problem.publish`) })).toBeVisible();
  const download = admin.waitForEvent("download");
  await button(admin, "Download as CSV").click();
  expect((await download).suggestedFilename()).toMatch(/^audit-log-.*\.csv$/);

  await admin.setViewportSize({ width: 375, height: 812 });
  for (const path of ["dashboard", "problems", `problems/${id}`, `problems/${id}?tab=code`, "submissions", "rejudges", "reports", "users", "judge", "settings", "audit"]) {
    await admin.goto(`/admin/${path}`);
    await expect(admin.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(admin.getByRole("status").filter({ hasText: "Loading…" })).toHaveCount(0);
    expect(await admin.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
  expect(errors).toEqual([]);
});
