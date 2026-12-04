import { defineConfig } from "@playwright/test";

// Run `pnpm build` first. Uses an installed Chrome if CHROME_PATH is set, else Playwright's Chromium
// (install once with `pnpm exec playwright install chromium`).
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://localhost:3123",
    viewport: { width: 1440, height: 1000 },
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] } : {},
  },
  webServer: { command: "pnpm start -p 3123", port: 3123, reuseExistingServer: true, timeout: 60_000 },
});
