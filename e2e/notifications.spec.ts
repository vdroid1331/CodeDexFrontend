import { expect, type Page, test } from "@playwright/test";

import { button, MAIL_URL, register } from "./helpers";

const bell = (page: Page) => page.getByRole("banner").getByRole("button", { name: /^Notifications/ });

test("answers arrive live on every page, and by email if the user wants that", async ({ page: ann, browser }) => {
  const errors: string[] = [];
  const bob = await (await browser.newContext()).newPage();
  for (const page of [ann, bob]) page.on("pageerror", (error) => errors.push(error.message));
  const annName = await register(ann);
  const bobName = await register(bob);
  const title = `Question of ${annName}`;

  await ann.goto("/settings#notifications");
  await expect(ann.getByLabel("Moderation: Here")).toBeDisabled();
  await ann.getByLabel("Discussions: Email").click();
  await expect(ann.getByLabel("Discussions: Email")).toBeChecked();
  await ann.reload();
  await expect(ann.getByLabel("Discussions: Email")).toBeChecked();

  await ann.goto("/discuss/new");
  await ann.getByLabel("Title", { exact: true }).fill(title);
  await ann.getByRole("textbox", { name: "Text" }).fill("Who can help?");
  await button(ann, "Post").click();
  await expect(ann.getByRole("heading", { name: title })).toBeVisible();
  const post = new URL(ann.url()).pathname;

  // While she solves a problem
  await ann.goto("/problems/maximum-subarray");
  await expect(bell(ann)).toHaveAccessibleName("Notifications");
  await bob.goto(post);
  for (const text of ["I can", "Really"]) {
    await bob.getByLabel("Write a comment").fill(text);
    await button(bob, "Comment").click();
    await expect(bob.getByRole("article").filter({ hasText: text })).toBeVisible();
  }
  await expect(bell(ann)).toHaveAccessibleName("Notifications, 2 unread");
  await expect(bell(bob)).toHaveAccessibleName("Notifications");
  await bell(ann).click();
  await ann.getByRole("link", { name: `${bobName} commented on “${title}”` }).first().click();
  await expect(ann.getByRole("article").filter({ hasText: "Really" })).toBeVisible();
  await expect(bell(ann)).toHaveAccessibleName("Notifications, 1 unread");

  // One email is enough until she has looked
  await expect(async () => {
    const mail = await ann.request.get(`${MAIL_URL}/api/v1/search?query=${encodeURIComponent(`to:${annName}@example.com subject:commented`)}`);
    expect((await mail.json()).messages.map(({ Subject }: { Subject: string }) => Subject)).toEqual([`${bobName} commented on “${title}”`]);
  }).toPass();

  await ann.getByRole("article").filter({ hasText: "I can" }).getByRole("button", { name: "Reply" }).click();
  await ann.getByLabel(`Reply to ${bobName}`).fill("Please do");
  await ann.getByLabel(`Reply to ${bobName}`).locator("xpath=../..").getByRole("button", { name: "Reply", exact: true }).click();
  await expect(bell(bob)).toHaveAccessibleName("Notifications, 1 unread");

  await bell(ann).click();
  await ann.getByRole("link", { name: "All notifications" }).click();
  await button(ann, "Unread").click();
  await expect(ann.getByRole("main").getByRole("listitem")).toHaveCount(1);
  await button(ann, "Mark all as read").click();
  await expect(ann.getByText("You have read everything.")).toBeVisible();
  await expect(bell(ann)).toHaveAccessibleName("Notifications");
  await button(ann, "All").click();
  await expect(ann.getByRole("main").getByRole("listitem")).toHaveCount(2);

  await ann.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/notifications", "/settings", "/problems/maximum-subarray"]) {
    await ann.goto(path);
    await expect(ann.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(ann.getByRole("status").filter({ hasText: "Loading…" })).toHaveCount(0);
    await bell(ann).click();
    const menu = await ann.getByRole("link", { name: "All notifications" }).boundingBox();
    expect(menu!.x, path).toBeGreaterThanOrEqual(0);
    expect(await ann.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
  expect(errors).toEqual([]);
});
