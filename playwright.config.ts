import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    locale: "en-US",
    timezoneId: "America/Chicago",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: {
    // What visitors get. The dev server reloads the page when it compiles a new route, which can
    // cancel a navigation or empty a form in the middle of a test.
    command: "npm run build && npm start -- --hostname 127.0.0.1 --port 3100",
    env: { BOOKING_E2E: "true", NEXT_PUBLIC_DEMO_MODE: "true" },
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
