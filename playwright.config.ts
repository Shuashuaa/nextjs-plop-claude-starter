import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config for this Next.js app.
 *
 * Conventions (see .claude/rules/coding.md › Testing):
 * - Serial mode, single worker, one shared browser context per project.
 * - Dev server is pinned to its OWN port (E2E_PORT, default 3000) so multiple
 *   apps can run E2E simultaneously without port conflicts.
 * - Auth: the `setup` project signs in once and saves storageState; the
 *   `chromium` project reuses it. With no creds (base scaffold has no auth),
 *   setup writes an empty state and tests run unauthenticated. See
 *   e2e/auth.setup.ts.
 */

const PORT = process.env.E2E_PORT ?? "3000";
// When E2E_BASE_URL is set we test a remote/already-running app and skip webServer.
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // Serial: shared page across a spec, no cross-spec parallelism.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  projects: [
    // Signs in once, persists storageState for the browser project below.
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/user.json",
      },
      dependencies: ["setup"],
    },
  ],

  // Boot the app for local runs only. If E2E_BASE_URL is set, assume it is up.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `next dev --port ${PORT}`,
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
