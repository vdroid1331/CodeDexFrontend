import { expect, type Page, test } from "@playwright/test";

import { button, inContainer, inDialog, makeAdmin, register } from "./helpers";

type Question = { type: "options"; options: { text: string; isRight: boolean }[] } | { type: "number"; answer: number };

/** Tests choose at random, so the answers come from the sample questions. On this topic, all have one right answer, and the same for everyone. */
const TOPIC = "Databases";
const questions: { title: string; question: Question }[] = JSON.parse(
  inContainer("problem", "node", "-e", `console.log(JSON.stringify(require('./scripts/questions').filter(({ problem }) => problem.tags.includes('${TOPIC}')).map(({ problem: { title, question } }) => ({ title, question }))))`)
);

const right = (page: Page) => page.getByRole("status").filter({ hasText: "Right!" });

test("a quiz question, a number and a written answer", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  // Guests choose first, and log in then
  await page.goto("/problems/up-and-down-again");
  await expect(page.getByRole("heading", { name: "13202. Up and Down Again" })).toBeVisible();
  await page.getByLabel("It is 5% higher").check();
  await button(page, "Check the answer").click();
  await expect(page).toHaveURL(/\/login/);
  await register(page);

  // Nothing that is sent before the answer gives it away
  const loaded = page.waitForResponse(/problems\/up-and-down-again$/);
  await page.goto("/problems/up-and-down-again");
  expect(await (await loaded).text()).not.toMatch(/isRight|larger price/);
  await expect(page.getByLabel("It is 5% higher")).toBeChecked();
  await button(page, "Check the answer").click();
  await expect(page.getByText("Not right yet.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Explanation" })).toHaveCount(0);
  await page.getByLabel("It is the same").check();
  await button(page, "Check the answer").click();
  await expect(right(page)).toBeVisible();
  await expect(page.getByRole("region", { name: "Explanation" })).toContainText("larger price");
  await page.getByRole("tab", { name: "Your answers" }).click();
  await expect(page.getByRole("tabpanel").getByRole("listitem")).toHaveText([/^Right/, /^Not right/]);

  // Who looks first doesn't solve it on that day
  await page.goto("/problems/one-number-less");
  const answer = page.getByRole("textbox", { name: "Your answer" });
  await answer.fill("twenty");
  await expect(page.getByText("Write a plain number")).toBeVisible();
  await expect(button(page, "Check the answer")).toBeDisabled();
  await answer.fill("27");
  await button(page, "Check the answer").click();
  await button(page, "Show the right answer").click();
  await expect(page.getByText("Right is 28")).toBeVisible();
  await button(page, "Answer it again").click();
  await answer.fill("28");
  await button(page, "Check the answer").click();
  await expect(right(page)).toContainText("on another day");

  // Written answers survive a reload, and are done, not solved
  await page.goto("/problems/a-disagreement-at-work");
  await answer.fill("We argued about tabs.");
  await page.reload();
  await expect(answer).toHaveValue("We argued about tabs.");
  await button(page, "Send the answer").click();
  await expect(page.getByRole("region", { name: "Model answer" })).toContainText("Situation.");
  await page.getByLabel("What you learned").check();
  await expect(page.getByText("1 of 7 ticked")).toBeVisible();
  await page.goto("/problems?kind=written&progress=done");
  await expect(page.getByRole("main").locator(".row-list").getByRole("listitem")).toHaveText([/Done.*A Disagreement at Work.*Written/]);
  await page.goto("/problems?kind=choice&progress=solved");
  await expect(page.getByRole("main").locator(".row-list").getByRole("listitem")).toHaveText([/Solved.*Up and Down Again.*Quiz/]);
  expect(errors).toEqual([]);
});

test("a generated question has other numbers for each user, and its chart can be read as a table", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const path = "/problems/the-average-of-the-bars";
  const table = page.locator("figure table");
  const readNumbers = async () => {
    await expect(page.locator("figure")).toBeVisible();
    return (await table.textContent())!;
  };
  await page.goto(path);
  await expect(page.getByText("These numbers are only yours.")).toBeVisible();
  const ofGuest = await readNumbers();

  await register(page);
  const refreshed = page.waitForResponse(/\/auth\/refresh$/);
  await page.goto(path);
  const { data } = await (await refreshed).json();
  await expect(async () => expect(await readNumbers()).not.toBe(ofGuest)).toPass();
  const { description, question } = JSON.parse(
    inContainer("problem", "node", "-e", `console.log(JSON.stringify(require('./src/generators').generate('the-average-of-the-bars', '${data.user.id}:' + require('codedex-shared/contracts').toDay())))`)
  );
  const [{ values }] = JSON.parse(description.match(/```chart\n(.*)\n/)[1]).series;
  await page.getByText("Show as a table").click();
  await expect(table.getByRole("cell")).toHaveText(values.map(String));

  await page.getByRole("textbox", { name: "Your answer" }).fill(String(question.answer));
  await button(page, "Check the answer").click();
  await expect(right(page)).toBeVisible();
  // What was asked stays with the answer, because tomorrow the question is another one
  await page.getByRole("tab", { name: "Your answers" }).click();
  await page.getByRole("tabpanel").getByRole("listitem").getByRole("button").click();
  await expect(page.getByRole("tabpanel").locator("figure").filter({ visible: true })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("a timed test is saved while it runs, and shows what was right at the end", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  await register(page);

  await page.goto("/interviews");
  await page.getByRole("link", { name: "take a timed test" }).click();
  await page.getByLabel("Questions").selectOption("5");
  await page.getByLabel("Topic").selectOption(TOPIC);
  await page.getByLabel("Marks").selectOption("4 right, −1 wrong");
  await button(page, "Start the test").click();
  await expect(page.getByRole("timer")).toHaveText(/^4:\d\d$/);

  /** On the page of the question that is open. */
  const give = async (isRight: boolean) => {
    const title = (await page.getByRole("heading", { level: 2 }).innerText()).replace(/^\d+\. /, "");
    const { question } = questions.find((question) => question.title === title)!;
    if (question.type === "number") await page.getByRole("textbox", { name: "Your answer" }).fill(String(isRight ? question.answer : 9999));
    else {
      const options = page.getByRole("radio");
      const texts = await options.evaluateAll((all) => all.map((option) => option.closest("label")!.innerText.trim()));
      const plain = (text: string) => text.replace(/`/g, "");
      const index = texts.findIndex((text) => question.options.some((option) => option.isRight === isRight && plain(option.text) === text));
      await options.nth(index).check();
    }
  };
  await give(true);
  await button(page, "Next").click();
  await give(false);
  await button(page, "Next").click();
  await give(true);
  await page.getByLabel("Mark for later").check();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  // It goes on after a reload, and only one runs at a time
  await page.reload();
  await expect(page.getByRole("button", { name: "Question 1, answered" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Question 3, answered, marked for later" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Question 4, no answer" })).toBeVisible();
  await page.goto("/tests");
  await page.getByRole("link", { name: "Go back to it" }).click();
  await button(page, "End the test").click();

  const result = page.getByRole("region", { name: "Result" });
  await expect(result).toContainText("7 of 20 marks");
  await expect(result).toContainText("2 right · 1 wrong · 2 without an answer");
  await button(page, "Wrong").click();
  await expect(page.getByText("Explanation")).toHaveCount(1);
  await page.getByRole("link", { name: "All tests" }).click();
  await expect(page.getByRole("link", { name: /Databases.*5 questions.*7 of 20 marks/ })).toBeVisible();
  await page.goto("/problems?progress=solved");
  await expect(page.getByRole("main").locator(".row-list").getByRole("listitem")).toHaveCount(2);
  expect(errors).toEqual([]);
});

test("an admin writes a question and uploads others", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await makeAdmin(page, await register(page));
  const now = Date.now();

  await page.goto("/admin/problems");
  await button(page, "New problem").click();
  await page.getByRole("dialog").getByLabel("Title").fill(`Pick ${now}`);
  await page.getByRole("dialog").getByLabel("Users answer with").selectOption("choice");
  await button(page, "Create the draft").click();
  await expect(page.getByRole("tab", { name: "Tests" })).toHaveCount(0);
  await page.getByRole("textbox", { name: /^Explanation/ }).fill("Two is even.");
  await page.getByRole("tab", { name: "Answer" }).click();
  await page.getByRole("textbox", { name: "Option 1" }).fill("one");
  await page.getByRole("textbox", { name: "Option 2" }).fill("two");
  await button(page, "Save").click();
  await page.getByRole("tab", { name: "Checks and publishing" }).click();
  await expect(page.getByText("Version 2 is ready.")).toBeVisible();

  // The wrong one was marked, and the history shows it
  await page.getByRole("tab", { name: "Answer" }).click();
  await page.getByLabel("Option 2 is right").check();
  await button(page, "Save").click();
  await expect(page.getByText("Version 3")).toBeVisible();
  await page.getByRole("tab", { name: "History" }).click();
  await button(page, "Compare version 2").click();
  await expect(page.locator(".admin-editor")).toContainText("[x] two");
  await page.getByRole("tab", { name: "Checks and publishing" }).click();
  await expect(page.getByRole("button", { name: "Reserve for a contest" })).toHaveCount(0);
  await button(page, "Publish version 3").click();
  await inDialog(page, "Publish").click();
  await page.getByRole("link", { name: "See it as a user" }).click();
  await page.getByLabel("two").check();
  await button(page, "Check the answer").click();
  await expect(right(page)).toBeVisible();

  const upload = async (questions: unknown) => {
    await page.goto("/admin/problems");
    await button(page, "Upload questions").click();
    await page.getByLabel("File with questions").setInputFiles({ name: "questions.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ questions })) });
    await page.getByLabel("Publish those that are complete").check();
    await button(page, "Upload").click();
  };
  const number = { title: `Count ${now}`, difficulty: "easy", description: "How many?", question: { type: "number", answer: 3 }, editorial: "Three." };
  await upload([{ ...number, dificulty: "easy" }]);
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("questions[1]");
  await upload([number, { ...number, title: `Open ${now}`, question: { type: "number" } }, { ...number, title: `Pick ${now}` }]);
  await expect(page.getByRole("dialog")).toContainText("2 questions added, 1 of them published.");
  await expect(page.getByRole("dialog")).toContainText("1 title was there already");
  await expect(page.getByRole("dialog").getByRole("listitem").filter({ hasText: "Write the right number" })).toBeVisible();
  expect(errors).toEqual([]);
});
