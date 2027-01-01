// Runs the tests of all problems about pages in a real browser: every solution has to pass, and every trap has to fail.
// npm run check:pages [-- part of a title]. The problems come from the problem service next to this folder, or from PROBLEMS.
import { createRequire } from "node:module";
import { resolve } from "node:path";

import { chromium } from "@playwright/test";
import { createServer } from "vite";

const folder = resolve(process.env.PROBLEMS ?? "../code-dex-problem-service", "scripts/frontend");
const { sources } = createRequire(import.meta.url)(folder);
const only = process.argv[2]?.toLowerCase();
const isLoud = process.env.LOUD; // says why the others failed, too
const PAGES = 6;

const jobs = sources
  .filter(({ title }) => !only || title.toLowerCase().includes(only))
  .flatMap(({ title, question, traps }) => [
    { title, name: "solution", question, files: question.solution, hasToPass: true },
    { title, name: "what users start with", question, files: question.files, hasToPass: false },
    ...traps.map(({ name, files }) => ({ title, name: `trap: ${name}`, question, files, hasToPass: false })),
  ]);
if (jobs.length === 0) throw new Error("There is no such problem");

const server = await createServer({ logLevel: "error", server: { port: 0, host: "127.0.0.1" } });
await server.listen();
const { port } = server.httpServer.address();
const browser = await chromium.launch({ channel: "chrome" }); // the installed one, as in playwright.config.ts
let failed = 0;
const queue = [...jobs];

async function work() {
  // A window of its own, or only one of them would be drawn
  const page = await (await browser.newContext()).newPage();
  await page.route("**/blank", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Check</title>" }));
  await page.goto(`http://127.0.0.1:${port}/blank`);
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { title, name, hasToPass, files, question } = job;
    const { library, setup, tests } = question;
    const start = Date.now();
    const results = await page.evaluate(
      async ([page, tests]) => {
        const { default: runTests } = await import("/src/frame/runTests.ts");
        return runTests(page, tests, { signal: new AbortController().signal });
      },
      [{ library, setup, files }, tests],
    );
    const wrong = results.flatMap(({ isPassed, message }, i) => (isPassed ? [] : [`${tests[i].name}: ${message}`]));
    const isGood = hasToPass === (wrong.length === 0);
    if (!isGood) failed++;
    console.log(`${isGood ? "ok  " : "FAIL"} ${title}, ${name} (${tests.length - wrong.length}/${tests.length}, ${Date.now() - start} ms)`);
    if (!isGood || (isLoud && !hasToPass)) for (const line of wrong) console.log(`       ${line}`);
  }
}
await Promise.all(Array.from({ length: PAGES }, work));
console.log(`${jobs.length} checks of ${new Set(jobs.map(({ title }) => title)).size} problems, ${failed} failed`);
await browser.close();
await server.close();
process.exit(failed > 0 ? 1 : 0);
