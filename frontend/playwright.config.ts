import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (tasks 29–33, design 7). They run against the deployed app:
 *   E2E_BASE_URL=https://revotask-ihsan.vercel.app npx playwright test
 * The API sleeps on Render's free plan, so global setup wakes it first and timeouts are
 * generous. No test uses waitForTimeout: every wait is a web-first assertion (FE-14).
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false, // one free API instance: keep the load small and the journey ordered
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
  },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile-iphone-13", use: { ...devices["iPhone 13"] } },
  ],
});
