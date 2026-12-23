import { defineConfig } from "@playwright/test";
import "dotenv/config";
const baseURL = "http://127.0.0.1:" + (process.env.PORT || 3000);
export default defineConfig({
  testDir: "e2e",
  webServer: { command: "npm start", url: baseURL },
  use: {
    baseURL,
    viewport: { width: 1360, height: 900 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
});
