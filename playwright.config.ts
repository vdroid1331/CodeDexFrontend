import { defineConfig } from "@playwright/test";

// Needs the whole system, see codedex-infra. Uses the installed Chrome, so there is no browser to download.
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  fullyParallel: true,
  expect: { timeout: 30_000 }, // code is compiled and judged
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: process.env.E2E_URL ?? "http://localhost:8080",
    channel: "chrome",
    trace: "retain-on-failure",
  },
});
