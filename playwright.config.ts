import { defineConfig } from "@playwright/test";

// Needs the whole system, see codedex-infra. Uses the installed Chrome, so there is no browser to download.
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  fullyParallel: true,
  workers: process.env.CI ? 3 : undefined, // most of the time, a test waits for the judge
  expect: { timeout: 20_000 }, // code is compiled and judged
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["github"]] : "list", // on GitHub, also next to the run, where no login is needed
  // The admin test turns things off for everyone, so it goes last and alone
  projects: [
    { name: "pages", testIgnore: /admin/ },
    { name: "admin", testMatch: /admin/, dependencies: ["pages"] },
  ],
  use: {
    baseURL: process.env.E2E_URL ?? "http://localhost:8080",
    channel: "chrome",
    actionTimeout: 15_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
