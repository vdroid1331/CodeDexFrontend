import { expect, type Page, test } from "@playwright/test";

import { button, editor, inContainer, inDialog, makeAdmin, register, write } from "./helpers";

const mongo = (database: string, script: string) => inContainer("mongo", "mongosh", "--quiet", database, "--eval", script);

// Without indentation, because the editor adds its own while text is typed
const WRONG = "class Solution: maxSubArray = lambda self, nums: max(nums) + 1";
const RIGHT = `from itertools import accumulate
step = lambda best, num: max(num, best + num) if num > -20000 else num
pairs = lambda nums: [(index, value) for index, value in enumerate(nums) if value is not None and index >= 0]
clean = lambda nums: [value if value < 99999 else 99999 for index, value in pairs(nums)]
class Solution: maxSubArray = lambda self, nums: max(accumulate(clean(nums), step))`;
const COPY = RIGHT.replace(/\bstep\b/g, "f").replace(/\bbest\b/g, "a").replace(/\bnum\b/g, "b").replace(/\bvalue\b/g, "x").replace(/\bindex\b/g, "i").replace(/\bclean\b/g, "g");

async function submit(page: Page, code: string, verdict: string) {
  await editor(page).getByLabel("Language").selectOption("PYTHON");
  await write(page, code);
  await button(page, "Submit").click();
  await expect(page.getByRole("heading", { name: verdict })).toBeVisible();
}

test("a contest with a copied solution, from the draft to the ratings and a virtual contest", async ({ page: admin, browser }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  const [ann, bob] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  for (const page of [admin, ann, bob]) page.on("pageerror", (error) => errors.push(error.message));
  const adminName = await register(admin);
  const annName = await register(ann);
  const bobName = await register(bob);
  await makeAdmin(admin, adminName);

  // A problem that nobody knows, like after "Reserve for a contest"
  const secret = `Secret sum ${Date.now()}`;
  const slug = secret.toLowerCase().replaceAll(" ", "-");
  const problemId = mongo("codedex_problems", `const { _id, number, ...rest } = db.problems.findOne({ slug: "maximum-subarray" }); print(db.problems.insertOne({ ...rest, title: "${secret}", slug: "${slug}", status: "reserved" }).insertedId.toString())`).trim();
  expect((await ann.request.get(`/api/v1/problems/${slug}`)).status()).toBe(404);

  const title = `Weekly ${Date.now()}`;
  await admin.goto("/admin/contests");
  await button(admin, "New contest").click();
  await admin.getByRole("dialog").getByLabel("Title").fill(title);
  await button(admin, "Create the draft").click();
  await expect(admin.getByText("Before it can be published: Add a problem.")).toBeVisible();
  await admin.getByLabel("Freeze in minutes").fill("15");
  await admin.getByLabel("Description").fill("Have **fun**");
  for (const name of [secret, "Pair With Target Sum"]) {
    await admin.getByPlaceholder("Part of its title").fill(name);
    await admin.keyboard.press("Enter");
    await button(admin, `Add ${name}`).click();
  }
  await button(admin, "Save").click();
  await expect(admin.getByText("Not saved yet")).toHaveCount(0);
  await expect(admin.getByText("Already public")).toHaveCount(1);
  await button(admin, "Publish").click();
  await inDialog(admin, "Publish").click();
  await expect(admin.getByText("Coming up")).toBeVisible();
  const path = new URL(admin.url()).pathname.replace("/admin", "");
  const id = path.split("/").at(-1)!;
  /** As if it had started so many minutes ago. */
  const goTo = (minute: number) =>
    mongo("codedex_submissions", `const start = Date.now() - ${minute} * 60000; db.contests.updateOne({ _id: ObjectId("${id}") }, { $set: { startsAt: new Date(start), endsAt: new Date(start + 90 * 60000) } })`);

  await ann.goto("/contests");
  await ann.getByRole("link", { name: new RegExp(title) }).click();
  await expect(ann.getByText("2 problems, which nobody can see before the start.")).toBeVisible();
  await button(ann, "Register").click();
  await expect(ann.getByText("You are in.")).toBeVisible();
  await expect(ann.getByRole("timer")).toContainText("day");

  goTo(-10);
  await expect(ann.getByRole("button", { name: "Notifications, 1 unread" })).toBeVisible();
  await button(ann, "Notifications, 1 unread").click();
  await expect(ann.getByRole("link", { name: `${title} starts soon` })).toBeVisible();

  goTo(20);
  await ann.reload();
  await ann.getByRole("link", { name: new RegExp(secret) }).click();
  await expect(ann.getByRole("timer")).toHaveText(/^1:(09|10):\d\d$/);
  await expect(ann.getByRole("tab", { name: "Editorial" })).toHaveCount(0);
  await submit(ann, WRONG, "Wrong answer");
  await submit(ann, RIGHT, "Accepted");
  await expect(ann.getByText("faster than", { exact: false })).toHaveCount(0);
  await ann.getByRole("link", { name: title }).click();
  await expect(ann.getByRole("link", { name: new RegExp(`${secret}.*Solved`) })).toBeVisible();
  await button(ann, "Standings").click();
  await expect(ann.getByRole("row", { name: new RegExp(`1 ${annName} 200 25:\\d\\d \\+1 20:\\d\\d`) })).toBeVisible();

  // In the last minutes, only the own results are known
  goTo(80);
  await bob.goto(path);
  await expect(bob.getByText("Register for this contest to see its problems.")).toBeVisible();
  await button(bob, "Register").click();
  await bob.getByRole("link", { name: new RegExp(secret) }).click();
  await submit(bob, COPY, "Accepted");
  await bob.getByRole("link", { name: "View this submission" }).click();
  await expect(bob.getByRole("heading", { name: secret })).toBeVisible();
  await bob.goto(`${path}?tab=standings`);
  await expect(bob.getByText("The standings are frozen until the end.", { exact: false })).toBeVisible();
  await expect(bob.getByRole("row", { name: new RegExp(`2 ${bobName} 0 0:00 \\?`) })).toBeVisible();

  await admin.getByRole("tab", { name: "Announcements" }).click();
  await admin.getByLabel("New announcement").fill("Ten minutes left");
  await button(admin, "Announce it").click();
  await expect(admin.getByRole("listitem").filter({ hasText: "Ten minutes left" })).toBeVisible();
  await ann.goto(path);
  await expect(ann.getByRole("main").getByText("Ten minutes left")).toBeVisible();

  goTo(91);
  await ann.reload();
  await expect(ann.getByText("This contest is over.", { exact: false })).toBeVisible();
  const published = await ann.request.get(`/api/v1/problems/${slug}`);
  expect(published.status()).toBe(200);
  // Only now it has a number
  expect((await published.json()).data.number).toBeGreaterThan(20000);

  await admin.getByRole("tab", { name: "Matches and ratings" }).click();
  await admin.getByRole("link", { name: "Compare" }).click();
  await expect(admin.getByRole("heading", { name: "Problem A in Python, 100% alike" })).toBeVisible();
  // Only with test answers, so that the free limit of a real model is never used up
  const summary = admin.getByRole("region", { name: "AI summary" });
  const isTest = await summary.getByText("Test mode").waitFor({ timeout: 5000 }).then(() => true, () => false);
  if (isTest) {
    await button(admin, "Compare them with AI").click();
    await expect(summary.getByRole("heading", { name: "If nobody copied" })).toBeVisible();
    await expect(admin.getByLabel(`Disqualify ${bobName}`)).not.toBeChecked();
  }
  await admin.getByLabel(`Disqualify ${bobName}`).check();
  await admin.getByLabel("Reason, which they will see").fill("The same solution as someone else");
  await button(admin, "Disqualify one user").click();
  await expect(admin.getByText(`Disqualified, by ${adminName}`, { exact: false })).toBeVisible();
  await button(admin, "All matches").click();
  await button(admin, "Update the ratings").click();
  await inDialog(admin, "Update").click();
  await expect(admin.getByText("The ratings are updated.")).toBeVisible();

  await bob.goto(path);
  await expect(bob.getByRole("main").getByText("The same solution as someone else")).toBeVisible();
  await bob.goto("/notifications");
  await expect(bob.getByRole("link", { name: `You were taken out of the standings of ${title}` })).toBeVisible();
  await ann.goto("/notifications");
  await expect(ann.getByRole("link", { name: `Your rating after ${title}: 1500 → 1500` })).toBeVisible();
  await ann.goto(`/u/${annName}`);
  await expect(ann.getByRole("region", { name: "Contest rating" }).getByRole("row", { name: new RegExp(`${title} 1 ±0 1500`) })).toBeVisible();
  await ann.goto("/ratings");
  await expect(ann.getByRole("heading", { name: "Ratings" })).toBeVisible();

  // Once more, with the standings of that time
  await bob.goto(path);
  await button(bob, "Start a virtual contest").click();
  await expect(bob.getByText("Your virtual contest ends in")).toBeVisible();
  await bob.getByRole("link", { name: new RegExp(secret) }).click();
  await submit(bob, COPY, "Accepted");
  await bob.goto(`${path}?tab=virtual`);
  await expect(bob.getByRole("row", { name: new RegExp(`1 ${bobName} Virtual 200`) })).toBeVisible();
  await button(bob, "Standings").click();
  await expect(bob.getByRole("row", { name: new RegExp(bobName) })).toHaveCount(0);

  for (const page of [admin, bob]) await page.setViewportSize({ width: 375, height: 812 });
  for (const [page, address] of [
    [bob, "/contests"], [bob, "/contests?list=past"], [bob, path], [bob, `${path}?tab=virtual`], [bob, `${path}/problems/${problemId}`], [bob, "/ratings"], [bob, `/u/${annName}`],
    [admin, "/admin/contests"], [admin, `/admin${path}`], [admin, `/admin${path}?tab=results`],
  ] as const) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Loading…" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), address).toBeLessThanOrEqual(375);
  }
  expect(errors).toEqual([]);
});
