import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgresql://app:app@localhost:5432/aihunter_e2e";

// The app must be built first (`npm run build`). The server runs the production build with the
// test-only fake X provider switched on (E2E_TEST_AUTH=1, local database only).
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  globalSetup: "./e2e/global-setup.ts",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL,
      E2E_TEST_AUTH: "1",
      AUTH_SECRET: "e2e-only-secret-not-for-production-000000",
      AUTH_URL: `http://localhost:${PORT}`,
      ADMIN_X_USERNAMES: "e2e_admin",
      X_CLIENT_ID: "e2e-placeholder",
      X_CLIENT_SECRET: "e2e-placeholder",
    },
  },
});
