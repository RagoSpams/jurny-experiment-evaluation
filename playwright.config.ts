import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60000,
  expect: { timeout: 15000 },
  reporter: [
    ["list"],
    ["json", { outputFile: "submission/browser-results.json" }],
  ],
  use: {
    baseURL: process.env.APP_URL || "http://127.0.0.1:3010",
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: process.env.APP_URL
    ? undefined
    : {
        command: "npm run start -- --port 3010",
        url: "http://127.0.0.1:3010",
        timeout: 60000,
        reuseExistingServer: false,
      },
});
