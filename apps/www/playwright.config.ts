import { defineConfig, devices } from "@playwright/test";
import { backendPort } from "./e2e-tests/support/env";

if (!process.env.E2E_APP_BASE_URL) {
  throw new Error("Environment variable E2E_APP_BASE_URL is not set");
}

// Fails right away when the port is missing, like the address above.
backendPort();

export default defineConfig({
  testDir: "./e2e-tests",
  globalSetup: "./e2e-tests/support/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_APP_BASE_URL,
    trace: "on-first-retry",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    ...(process.env.CI
      ? [
          {
            name: "firefox",
            use: { ...devices["Desktop Firefox"] },
          },

          {
            name: "webkit",
            use: { ...devices["Desktop Safari"] },
          },
          {
            name: "Mobile Chrome",
            use: { ...devices["Pixel 5"] },
          },
          {
            name: "Mobile Safari",
            use: { ...devices["iPhone 12"] },
          },
        ]
      : []),
  ],
});
