import { test as setup } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/**
 * One-time sign-in. Persists Cognito session to storageState so the browser
 * project reuses it (config: chromium `dependencies: ["setup"]`).
 *
 * Graceful fallbacks — the base scaffold ships NO auth, so this must never hard-
 * fail the suite:
 * - No E2E_USERNAME / E2E_PASSWORD env  → write empty state, run unauthenticated.
 * - /login has no form (Auth generator not run) → write empty state, continue.
 *
 * Set creds for an authenticated run (point at DEV resources only, per
 * .claude/rules/deployment.md):
 *   E2E_USERNAME=... E2E_PASSWORD=... npm run test:e2e
 */

const authFile = path.join("e2e", ".auth", "user.json");
const EMPTY_STATE = JSON.stringify({ cookies: [], origins: [] });

function writeEmptyState(): void {
  fs.mkdirSync(path.dirname(authFile), { recursive: true });
  fs.writeFileSync(authFile, EMPTY_STATE);
}

setup("authenticate", async ({ page }) => {
  const username = process.env.E2E_USERNAME;
  const password = process.env.E2E_PASSWORD;

  if (!username || !password) {
    writeEmptyState();
    return;
  }

  await page.goto("/login");

  const email = page.locator('input[type="email"]').first();
  const hasLoginForm = await email
    .waitFor({ state: "visible", timeout: 5_000 })
    .then(() => true)
    .catch(() => false);

  if (!hasLoginForm) {
    writeEmptyState();
    return;
  }

  await email.fill(username);
  await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();

  // Successful Cognito sign-in redirects to "/".
  await page.waitForURL((url) => new URL(url).pathname === "/", {
    timeout: 15_000,
  });

  fs.mkdirSync(path.dirname(authFile), { recursive: true });
  await page.context().storageState({ path: authFile });
});
