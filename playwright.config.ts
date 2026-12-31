import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  // The app as it runs in production, with our own sample recipes.
  webServer: {
    command: "npm run build && npm start",
    env: { RECIPES_DIR: "test-data/design", PORT: String(PORT) },
    url: `http://localhost:${PORT}`,
  },
});
